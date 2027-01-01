import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, ArrowLeftRight, Loader2, XCircle } from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  type ActiveSignerMode,
  type ActiveWalletSnapshot,
  type DexTickerData,
  type DexOrderBook,
  type DexOpenOrder,
  fetchDexTicker,
  fetchDexOrderBook,
  fetchDexOpenOrders,
  broadcastLimitOrderCreate,
  broadcastLimitOrderCancel,
  generateUniqueOrderId,
  formatDsteemExpiration,
  parseSteemRpcError,
} from '../../../services/steem/activeWalletService';

import {
  SteemDexOrderConfirmModal,
  type DexExpiryKey,
  type PendingDexOrderAction,
} from './SteemDexOrderConfirmModal';

interface SteemDexPanelProps {
  snapshot: ActiveWalletSnapshot;
  isUnlocked: boolean;
  signerMode?: ActiveSignerMode;
  onRefresh: () => Promise<void>;
  confirmDialog?: (msg: string) => Promise<boolean>;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: any) => string;
}

const EXPIRY_OFFSETS_SEC: Record<'1h' | '24h' | '7d' | '28d', number> = {
  '1h': 3600,
  '24h': 86400,
  '7d': 604800,
  '28d': 2419200,
};

export const SteemDexPanel: React.FC<SteemDexPanelProps> = ({
  snapshot,
  isUnlocked,
  signerMode = 'ACTIVE_VAULT',
  onRefresh,
  notify,
  t,
}) => {
  const [ticker, setTicker] = useState<DexTickerData | null>(null);
  const [orderBook, setOrderBook] = useState<DexOrderBook>({ bids: [], asks: [] });
  const [openOrders, setOpenOrders] = useState<DexOpenOrder[]>([]);
  const [loading, setLoading] = useState(false);

  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [priceStr, setPriceStr] = useState('');
  const [steemAmountStr, setSteemAmountStr] = useState('');
  const [fillOrKill, setFillOrKill] = useState(false);
  const [expiry, setExpiry] = useState<DexExpiryKey>('28d');
  const [submitting, setSubmitting] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingDexOrderAction | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const loadMarket = useCallback(async () => {
    setLoading(true);
    try {
      const [tk, book, orders] = await Promise.all([
        fetchDexTicker(),
        fetchDexOrderBook(10),
        fetchDexOpenOrders(snapshot.username),
      ]);
      setTicker(tk);
      setOrderBook(book);
      setOpenOrders(orders);
      setPriceStr((prev) => (prev ? prev : tk.latest > 0 ? tk.latest.toFixed(6) : ''));
    } catch {
      // ignore fetch error
    } finally {
      setLoading(false);
    }
  }, [snapshot.username]);

  useEffect(() => {
    void loadMarket();
  }, [loadMarket]);

  const priceNum = parseFloat(priceStr) || 0;
  const steemNum = parseFloat(steemAmountStr) || 0;
  const totalSbdNum = priceNum * steemNum;

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked) return notify(t('walletErrAccountLocked'), 'error');
    if (priceNum <= 0 || steemNum < 0.001 || totalSbdNum < 0.001) {
      return notify(t('walletErrInvalidAmountOrRecipient'), 'error');
    }

    const sellAsset: 'STEEM' | 'SBD' = side === 'sell' ? 'STEEM' : 'SBD';
    const receiveAsset: 'STEEM' | 'SBD' = side === 'sell' ? 'SBD' : 'STEEM';
    const amountToSell = side === 'sell' ? steemNum : totalSbdNum;
    const minToReceive = side === 'sell' ? totalSbdNum : steemNum;

    if (amountToSell < 0.001 || minToReceive < 0.001) {
      return notify(t('walletErrInvalidAmountOrRecipient'), 'error');
    }

    const maxAvail = sellAsset === 'STEEM' ? snapshot.steemBalance : snapshot.sbdBalance;
    if (amountToSell > maxAvail) {
      return notify(t('walletErrInsufficientBalance'), 'error');
    }

    const orderId = generateUniqueOrderId(openOrders);
    const expirationIso = formatDsteemExpiration(Date.now() + EXPIRY_OFFSETS_SEC[expiry] * 1000);

    setConfirmError(null);
    setPendingAction({
      type: 'create',
      side,
      orderId,
      sellAsset,
      receiveAsset,
      amountToSell,
      minToReceive,
      price: priceNum,
      fillOrKill,
      expiry,
      expirationIso,
    });
  };

  const handleRequestCancelOrder = (order: DexOpenOrder) => {
    if (!isUnlocked) return notify(t('walletErrAccountLocked'), 'error');
    setConfirmError(null);
    setPendingAction({
      type: 'cancel',
      order,
    });
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction) return;
    if (!isUnlocked) {
      const msg = t('walletErrAccountLocked');
      setConfirmError(msg);
      notify(msg, 'error');
      return;
    }

    setSubmitting(true);
    setConfirmError(null);
    try {
      if (pendingAction.type === 'create') {
        const expirationIso = formatDsteemExpiration(
          Date.now() + EXPIRY_OFFSETS_SEC[pendingAction.expiry] * 1000,
        );
        await broadcastLimitOrderCreate(
          {
            owner: snapshot.username,
            orderId: pendingAction.orderId,
            amountToSell: pendingAction.amountToSell,
            sellAsset: pendingAction.sellAsset,
            minToReceive: pendingAction.minToReceive,
            receiveAsset: pendingAction.receiveAsset,
            fillOrKill: pendingAction.fillOrKill,
            expirationIso,
          },
          signerMode,
        );
        setSteemAmountStr('');
      } else {
        await broadcastLimitOrderCancel(snapshot.username, pendingAction.order.orderid, signerMode);
      }

      setPendingAction(null);
      notify(t('walletTxSuccessNotify'), 'success');
      await Promise.all([onRefresh(), loadMarket()]);
    } catch (err: any) {
      const parsed = parseSteemRpcError(err, t('error'));
      setConfirmError(parsed);
      notify(parsed, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Ticker Strip */}
      <div className="p-3 rounded-2xl bg-[var(--bg-main)]/55 border border-token flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
          <div>
            <span className="text-[10px] uppercase text-muted-token block">{t('walletDexLastPrice')}</span>
            <strong className="text-primary">{ticker ? ticker.latest.toFixed(6) : '—'} SBD</strong>
          </div>
          <div>
            <span className="text-[10px] uppercase text-muted-token block">{t('walletDexHighestBid')}</span>
            <strong className="text-emerald-400">{ticker ? ticker.highestBid.toFixed(6) : '—'}</strong>
          </div>
          <div>
            <span className="text-[10px] uppercase text-muted-token block">{t('walletDexLowestAsk')}</span>
            <strong className="text-red-400">{ticker ? ticker.lowestAsk.toFixed(6) : '—'}</strong>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadMarket()}
          disabled={loading}
          className="px-2.5 py-1.5 rounded-lg border border-token text-muted-token hover:text-cyan-400 cursor-pointer inline-flex items-center gap-1"
        >
          <RefreshCw size={13} className={cn(loading && 'animate-spin')} />
          <span className="text-[11px] font-bold">{t('refresh')}</span>
        </button>
      </div>

      {/* Order Form + Order Book */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form
          autoComplete="off"
          onSubmit={(e) => void handleSubmitOrder(e)}
          className="p-4 rounded-2xl bg-[var(--bg-main)]/55 border border-token space-y-3"
        >
          <div className="grid grid-cols-2 gap-1.5 bg-[var(--bg-card)]/60 p-1 rounded-xl border border-token">
            <button
              type="button"
              onClick={() => setSide('buy')}
              className={cn(
                'py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer',
                side === 'buy' ? 'bg-emerald-600 text-on-accent' : 'text-muted-token hover:text-primary',
              )}
            >
              {t('walletDexBuySteem')}
            </button>
            <button
              type="button"
              onClick={() => setSide('sell')}
              className={cn(
                'py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer',
                side === 'sell' ? 'bg-red-600 text-on-accent' : 'text-muted-token hover:text-primary',
              )}
            >
              {t('walletDexSellSteem')}
            </button>
          </div>

          <div className="text-[11px] font-mono tabular-nums text-muted-token flex justify-between">
            <span>STEEM: <strong className="text-primary">{snapshot.steemBalance.toFixed(3)}</strong></span>
            <span>SBD: <strong className="text-primary">{snapshot.sbdBalance.toFixed(3)}</strong></span>
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
              {t('walletDexPriceLabel')} (SBD / STEEM)
            </label>
            <input
              type="number"
              autoComplete="off"
              step="0.000001"
              min="0.000001"
              value={priceStr}
              onChange={(e) => setPriceStr(e.target.value)}
              className="w-full surface-input border rounded-xl px-3 py-2 text-xs font-mono outline-none focus:ring-1 focus:ring-cyan-500"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
              {t('walletAmountLabel')} (STEEM)
            </label>
            <input
              type="number"
              autoComplete="off"
              step="0.001"
              min="0.001"
              value={steemAmountStr}
              onChange={(e) => setSteemAmountStr(e.target.value)}
              placeholder="0.000"
              className="w-full surface-input border rounded-xl px-3 py-2 text-xs font-mono outline-none focus:ring-1 focus:ring-cyan-500"
            />
          </div>

          <div className="flex items-center justify-between text-xs font-mono tabular-nums px-1">
            <span className="text-muted-token">{t('walletDexTotalSbd')}:</span>
            <strong className="text-cyan-400">{totalSbdNum.toFixed(3)} SBD</strong>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-secondary">
              <input
                type="checkbox"
                checked={fillOrKill}
                onChange={(e) => setFillOrKill(e.target.checked)}
                className="accent-[var(--accent)]"
              />
              <span>{t('walletDexFillOrKill')}</span>
            </label>

            <select
              value={expiry}
              onChange={(e) => setExpiry(e.target.value as DexExpiryKey)}
              className="surface-input border rounded-lg px-2 py-1 text-xs outline-none"
            >
              <option value="1h">{t('walletDexConfirmExpiry1h')}</option>
              <option value="24h">{t('walletDexConfirmExpiry24h')}</option>
              <option value="7d">{t('walletDexConfirmExpiry7d')}</option>
              <option value="28d">{t('walletDexConfirmExpiry28d')}</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting || !isUnlocked}
            className={cn(
              'w-full min-h-[38px] py-2 rounded-xl text-xs font-bold text-on-accent inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50',
              side === 'buy' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-red-600 hover:bg-red-500',
            )}
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <ArrowLeftRight size={14} />}
            <span>{side === 'buy' ? t('walletDexBuySteem') : t('walletDexSellSteem')}</span>
          </button>
        </form>

        {/* Order Book */}
        <div className="p-4 rounded-2xl bg-[var(--bg-main)]/55 border border-token space-y-3 text-[11px] font-mono tabular-nums">
          <div className="text-xs font-sans font-bold text-primary">
            {t('walletDexOrderBookTitle')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-[10px] font-sans font-bold uppercase text-emerald-400 mb-1">
                {t('walletDexBidsLabel')}
              </div>
              <div className="space-y-1 max-h-44 overflow-y-auto custom-scrollbar">
                {orderBook.bids.slice(0, 8).map((row, idx) => (
                  <button
                    key={`bid-${idx}`}
                    type="button"
                    onClick={() => setPriceStr(row.price.toFixed(6))}
                    className="w-full flex justify-between px-1.5 py-0.5 rounded hover:bg-emerald-500/10 text-left cursor-pointer"
                  >
                    <span className="text-emerald-400">{row.price.toFixed(4)}</span>
                    <span className="text-secondary">{row.steem.toFixed(1)}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-sans font-bold uppercase text-red-400 mb-1">
                {t('walletDexAsksLabel')}
              </div>
              <div className="space-y-1 max-h-44 overflow-y-auto custom-scrollbar">
                {orderBook.asks.slice(0, 8).map((row, idx) => (
                  <button
                    key={`ask-${idx}`}
                    type="button"
                    onClick={() => setPriceStr(row.price.toFixed(6))}
                    className="w-full flex justify-between px-1.5 py-0.5 rounded hover:bg-red-500/10 text-left cursor-pointer"
                  >
                    <span className="text-red-400">{row.price.toFixed(4)}</span>
                    <span className="text-secondary">{row.steem.toFixed(1)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Open Orders */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-muted-token">
          {t('walletDexOpenOrdersTitle')} ({openOrders.length})
        </div>
        {openOrders.length === 0 ? (
          <div className="p-3 rounded-xl bg-[var(--bg-main)]/40 border border-subtle-token text-xs text-muted-token text-center">
            {t('walletDexNoOpenOrders')}
          </div>
        ) : (
          openOrders.map((ord) => (
            <div
              key={ord.orderid}
              className="p-3 rounded-xl bg-[var(--bg-main)]/55 border border-token flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums"
            >
              <div>
                <span className="text-cyan-400 font-bold">#{ord.orderid}</span>
                <span className="ml-2 text-primary">{ord.forSale}</span>
                <span className="ml-2 text-muted-token">@ {ord.realPrice.toFixed(5)}</span>
              </div>
              <button
                type="button"
                disabled={submitting || !isUnlocked}
                onClick={() => handleRequestCancelOrder(ord)}
                className="px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 text-[11px] font-sans font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <XCircle size={12} />
                <span>{t('walletDexCancelOrderBtn')}</span>
              </button>
            </div>
          ))
        )}
      </div>

      <SteemDexOrderConfirmModal
        action={pendingAction}
        accountName={snapshot.username}
        signerMode={signerMode}
        submitting={submitting}
        errorMessage={confirmError}
        onConfirm={() => void handleConfirmPendingAction()}
        onClose={() => {
          if (!submitting) {
            setPendingAction(null);
            setConfirmError(null);
          }
        }}
        t={t}
      />
    </div>
  );
};
