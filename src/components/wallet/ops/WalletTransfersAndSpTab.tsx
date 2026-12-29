import React, { useState, useEffect, useCallback } from 'react';
import {
  Send,
  Zap,
  ArrowDownCircle,
  Users,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  XCircle,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  type ActiveSignerMode,
  type ActiveWalletSnapshot,
  type VestingDelegationEntry,
  cleanAccountName,
  isValidSteemAccountFormat,
  checkAccountExists,
  fetchVestingDelegations,
  spToVests,
  broadcastTransfer,
  broadcastPowerUp,
  broadcastPowerDown,
  broadcastDelegateSp,
} from '../../../services/steem/activeWalletService';

interface WalletTransfersAndSpTabProps {
  snapshot: ActiveWalletSnapshot;
  isUnlocked: boolean;
  signerMode?: ActiveSignerMode;
  onRefresh: () => Promise<void>;
  confirmDialog: (msg: string) => Promise<boolean>;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: any) => string;
}

type OpSubTab = 'transfer' | 'power' | 'delegations';

export const WalletTransfersAndSpTab: React.FC<WalletTransfersAndSpTabProps> = ({
  snapshot,
  isUnlocked,
  signerMode = 'ACTIVE_VAULT',
  onRefresh,
  confirmDialog,
  notify,
  t,
}) => {
  const [subTab, setSubTab] = useState<OpSubTab>('transfer');

  // Transfer state
  const [txAsset, setTxAsset] = useState<'STEEM' | 'SBD'>('STEEM');
  const [txTo, setTxTo] = useState('');
  const [txToValid, setTxToValid] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [txAmount, setTxAmount] = useState('');
  const [txMemo, setTxMemo] = useState('');
  const [txBusy, setTxBusy] = useState(false);

  // Power Up / Power Down state
  const [puTo, setPuTo] = useState(snapshot.username);
  const [puToValid, setPuToValid] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [puAmount, setPuAmount] = useState('');
  const [puBusy, setPuBusy] = useState(false);

  const [pdAmountSp, setPdAmountSp] = useState('');
  const [pdBusy, setPdBusy] = useState(false);

  // Delegations state
  const [delegations, setDelegations] = useState<VestingDelegationEntry[]>([]);
  const [delLoading, setDelLoading] = useState(false);
  const [delTo, setDelTo] = useState('');
  const [delToValid, setDelToValid] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [delSp, setDelSp] = useState('');
  const [delBusy, setDelBusy] = useState(false);

  useEffect(() => {
    setPuTo(snapshot.username);
    setPuToValid('idle');
  }, [snapshot.username]);

  // Debounced recipient validation for Transfer
  useEffect(() => {
    const clean = cleanAccountName(txTo);
    if (!clean) {
      setTxToValid('idle');
      return;
    }
    if (!isValidSteemAccountFormat(clean)) {
      setTxToValid('invalid');
      return;
    }
    setTxToValid('checking');
    const timer = setTimeout(() => {
      void checkAccountExists(clean)
        .then((exists) => setTxToValid(exists ? 'valid' : 'invalid'))
        .catch(() => setTxToValid('idle'));
    }, 350);
    return () => clearTimeout(timer);
  }, [txTo]);

  // Debounced recipient validation for Power Up
  useEffect(() => {
    const clean = cleanAccountName(puTo);
    if (!clean || clean === snapshot.username) {
      setPuToValid('idle');
      return;
    }
    if (!isValidSteemAccountFormat(clean)) {
      setPuToValid('invalid');
      return;
    }
    setPuToValid('checking');
    const timer = setTimeout(() => {
      void checkAccountExists(clean)
        .then((exists) => setPuToValid(exists ? 'valid' : 'invalid'))
        .catch(() => setPuToValid('idle'));
    }, 350);
    return () => clearTimeout(timer);
  }, [puTo, snapshot.username]);

  // Debounced recipient validation for Delegations
  useEffect(() => {
    const clean = cleanAccountName(delTo);
    if (!clean) {
      setDelToValid('idle');
      return;
    }
    if (!isValidSteemAccountFormat(clean) || clean === snapshot.username) {
      setDelToValid('invalid');
      return;
    }
    setDelToValid('checking');
    const timer = setTimeout(() => {
      void checkAccountExists(clean)
        .then((exists) => setDelToValid(exists ? 'valid' : 'invalid'))
        .catch(() => setDelToValid('idle'));
    }, 350);
    return () => clearTimeout(timer);
  }, [delTo, snapshot.username]);

  const loadDelegations = useCallback(async () => {
    setDelLoading(true);
    try {
      const list = await fetchVestingDelegations(snapshot.username, snapshot.steemPerVest);
      setDelegations(list);
    } catch {
      // ignore error
    } finally {
      setDelLoading(false);
    }
  }, [snapshot.username, snapshot.steemPerVest]);

  useEffect(() => {
    if (subTab === 'delegations') {
      void loadDelegations();
    }
  }, [subTab, loadDelegations]);

  const availableTransferBal = txAsset === 'STEEM' ? snapshot.steemBalance : snapshot.sbdBalance;

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked) {
      notify(t('walletErrAccountLocked'), 'error');
      return;
    }
    const cleanTo = cleanAccountName(txTo);
    const num = parseFloat(txAmount);
    if (!cleanTo || !isValidSteemAccountFormat(cleanTo) || !Number.isFinite(num) || num <= 0 || num > availableTransferBal) {
      notify(t('walletErrInvalidAmountOrRecipient'), 'error');
      return;
    }
    const exists = await checkAccountExists(cleanTo);
    if (!exists) {
      notify(t('walletErrAccountNotFound'), 'error');
      return;
    }

    const ok = await confirmDialog(
      `${t('walletConfirmTransferPrefix')} ${num.toFixed(3)} ${txAsset} -> @${cleanTo}?`,
    );
    if (!ok) return;

    setTxBusy(true);
    try {
      await broadcastTransfer(
        {
          from: snapshot.username,
          to: cleanTo,
          amount: num,
          asset: txAsset,
          memo: txMemo,
        },
        signerMode,
      );
      setTxAmount('');
      setTxMemo('');
      notify(t('walletTxSuccessNotify'), 'success');
      await onRefresh();
    } catch (err: any) {
      notify(err?.message || t('error'), 'error');
    } finally {
      setTxBusy(false);
    }
  };

  const handlePowerUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked) return notify(t('walletErrAccountLocked'), 'error');
    const num = parseFloat(puAmount);
    const cleanTo = cleanAccountName(puTo || snapshot.username);
    if (!cleanTo || !isValidSteemAccountFormat(cleanTo) || !Number.isFinite(num) || num <= 0 || num > snapshot.steemBalance) {
      return notify(t('walletErrInvalidAmountOrRecipient'), 'error');
    }
    if (cleanTo !== snapshot.username) {
      const exists = await checkAccountExists(cleanTo);
      if (!exists) {
        return notify(t('walletErrAccountNotFound'), 'error');
      }
    }
    if (!(await confirmDialog(`${t('walletPowerUpBtn')} ${num.toFixed(3)} STEEM -> @${cleanTo}?`))) {
      return;
    }
    setPuBusy(true);
    try {
      await broadcastPowerUp(
        { from: snapshot.username, to: cleanTo, amount: num },
        signerMode,
      );
      setPuAmount('');
      notify(t('walletTxSuccessNotify'), 'success');
      await onRefresh();
    } catch (err: any) {
      notify(err?.message || t('error'), 'error');
    } finally {
      setPuBusy(false);
    }
  };

  const handlePowerDown = async (cancel = false) => {
    if (!isUnlocked) return notify(t('walletErrAccountLocked'), 'error');
    const spNum = cancel ? 0 : parseFloat(pdAmountSp);
    if (!cancel && (!Number.isFinite(spNum) || spNum <= 0 || spNum > snapshot.availableSpToDelegateOrPowerDown)) {
      return notify(t('walletErrInvalidAmountOrRecipient'), 'error');
    }
    const vests = cancel ? 0 : spToVests(spNum, snapshot.steemPerVest);
    const promptMsg = cancel
      ? t('walletConfirmCancelPowerDown')
      : `${t('walletPowerDownBtn')} ${spNum.toFixed(3)} SP?`;
    if (!(await confirmDialog(promptMsg))) return;

    setPdBusy(true);
    try {
      await broadcastPowerDown(snapshot.username, vests, signerMode);
      if (!cancel) setPdAmountSp('');
      notify(t('walletTxSuccessNotify'), 'success');
      await onRefresh();
    } catch (err: any) {
      notify(err?.message || t('error'), 'error');
    } finally {
      setPdBusy(false);
    }
  };

  const handleDelegate = async (delegatee: string, spAmount: number) => {
    if (!isUnlocked) return notify(t('walletErrAccountLocked'), 'error');
    const clean = cleanAccountName(delegatee);
    if (!clean || clean === snapshot.username || !isValidSteemAccountFormat(clean) || !Number.isFinite(spAmount) || spAmount < 0) {
      return notify(t('walletErrInvalidAmountOrRecipient'), 'error');
    }
    if (!(await checkAccountExists(clean))) {
      return notify(t('walletErrAccountNotFound'), 'error');
    }
    const promptMsg =
      spAmount === 0
        ? `${t('walletDelegateRevokeBtn')} -> @${clean}?`
        : `${t('walletDelegateSubmitBtn')} ${spAmount.toFixed(3)} SP -> @${clean}?`;
    if (!(await confirmDialog(promptMsg))) return;

    setDelBusy(true);
    try {
      const vests = spAmount === 0 ? 0 : spToVests(spAmount, snapshot.steemPerVest);
      await broadcastDelegateSp(
        {
          delegator: snapshot.username,
          delegatee: clean,
          vestsAmount: vests,
        },
        signerMode,
      );
      setDelTo('');
      setDelSp('');
      notify(t('walletTxSuccessNotify'), 'success');
      await Promise.all([onRefresh(), loadDelegations()]);
    } catch (err: any) {
      notify(err?.message || t('error'), 'error');
    } finally {
      setDelBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 bg-[var(--bg-main)]/60 p-1 rounded-xl border border-token">
        {(
          [
            { id: 'transfer', icon: Send, label: t('walletSubTabTransfer') },
            { id: 'power', icon: Zap, label: t('walletSubTabPower') },
            { id: 'delegations', icon: Users, label: t('walletSubTabDelegations') },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={cn(
                'flex-1 min-w-[100px] py-1.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                active
                  ? 'bg-cyan-600 text-on-accent shadow-xs'
                  : 'text-muted-token hover:text-primary',
              )}
            >
              <Icon size={13} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {subTab === 'transfer' && (
        <form autoComplete="off" onSubmit={(e) => void handleTransfer(e)} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(['STEEM', 'SBD'] as const).map((sym) => (
              <button
                key={sym}
                type="button"
                onClick={() => setTxAsset(sym)}
                className={cn(
                  'py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer flex items-center justify-between',
                  txAsset === sym
                    ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.14)] text-primary'
                    : 'border-token bg-[var(--bg-main)]/40 text-muted-token',
                )}
              >
                <span>{sym}</span>
                <span className="font-mono tabular-nums text-[11px] text-cyan-400">
                  {(sym === 'STEEM' ? snapshot.steemBalance : snapshot.sbdBalance).toFixed(3)}
                </span>
              </button>
            ))}
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
              {t('walletRecipientLabel')}
            </label>
            <div className="relative">
              <input
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                value={txTo}
                onChange={(e) => setTxTo(e.target.value)}
                placeholder="@username"
                className="w-full surface-input border rounded-xl pl-3 pr-9 py-2 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                {txToValid === 'checking' && <Loader2 size={14} className="animate-spin text-muted-token" />}
                {txToValid === 'valid' && <CheckCircle2 size={14} className="text-emerald-400" />}
                {txToValid === 'invalid' && <AlertTriangle size={14} className="text-red-400" />}
              </span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[10px] font-bold uppercase text-muted-token">
                {t('walletAmountLabel')} ({txAsset})
              </label>
              <button
                type="button"
                onClick={() => setTxAmount(availableTransferBal.toFixed(3))}
                className="text-[10px] font-mono font-bold text-cyan-400 hover:underline cursor-pointer"
              >
                MAX: {availableTransferBal.toFixed(3)}
              </button>
            </div>
            <input
              type="number"
              autoComplete="off"
              step="0.001"
              min="0.001"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              placeholder="0.000"
              className="w-full surface-input border rounded-xl px-3 py-2 text-xs font-mono outline-none focus:ring-1 focus:ring-cyan-500"
            />
          </div>

          <div>
            <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
              {t('walletMemoLabel')}
            </label>
            <input
              type="text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-lpignore="true"
              data-form-type="other"
              value={txMemo}
              onChange={(e) => setTxMemo(e.target.value)}
              placeholder={t('walletMemoPlaceholder')}
              className="w-full surface-input border rounded-xl px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
            />
          </div>

          <button
            type="submit"
            disabled={txBusy || !isUnlocked}
            className="w-full min-h-[40px] py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-on-accent rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {txBusy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            <span>{t('walletTransferSendBtn')}</span>
          </button>
        </form>
      )}

      {subTab === 'power' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Power Up */}
          <form
            autoComplete="off"
            onSubmit={(e) => void handlePowerUp(e)}
            className="p-4 rounded-2xl bg-[var(--bg-main)]/55 border border-token space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
              <Zap size={15} />
              <span>{t('walletPowerUpTitle')}</span>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
                {t('walletRecipientLabel')}
              </label>
              <div className="relative">
                <input
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  value={puTo}
                  onChange={(e) => setPuTo(e.target.value)}
                  className="w-full surface-input border rounded-xl pl-3 pr-9 py-2 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  {puToValid === 'checking' && <Loader2 size={14} className="animate-spin text-muted-token" />}
                  {puToValid === 'valid' && <CheckCircle2 size={14} className="text-emerald-400" />}
                  {puToValid === 'invalid' && <AlertTriangle size={14} className="text-red-400" />}
                </span>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[10px] font-bold uppercase text-muted-token">STEEM</label>
                <button
                  type="button"
                  onClick={() => setPuAmount(snapshot.steemBalance.toFixed(3))}
                  className="text-[10px] font-mono text-cyan-400 hover:underline cursor-pointer"
                >
                  MAX: {snapshot.steemBalance.toFixed(3)}
                </button>
              </div>
              <input
                type="number"
                autoComplete="off"
                step="0.001"
                min="0.001"
                value={puAmount}
                onChange={(e) => setPuAmount(e.target.value)}
                placeholder="0.000"
                className="w-full surface-input border rounded-xl px-3 py-2 text-xs font-mono outline-none focus:ring-1 focus:ring-cyan-500"
              />
            </div>
            <button
              type="submit"
              disabled={puBusy || !isUnlocked}
              className="w-full min-h-[38px] py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-on-accent rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {puBusy && <Loader2 size={14} className="animate-spin" />}
              <span>{t('walletPowerUpBtn')}</span>
            </button>
          </form>

          {/* Power Down */}
          <div className="p-4 rounded-2xl bg-[var(--bg-main)]/55 border border-token space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
                <ArrowDownCircle size={15} />
                <span>{t('walletPowerDownTitle')}</span>
              </div>
              <span className="text-[10px] font-mono tabular-nums text-muted-token">
                {snapshot.availableSpToDelegateOrPowerDown.toFixed(2)} SP
              </span>
            </div>

            {snapshot.isPoweringDown && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] space-y-1">
                <div className="font-bold text-amber-400">
                  {t('profilePowerDownStatus')}: {snapshot.vestingWithdrawRateSp.toFixed(2)} SP/wk
                </div>
                <button
                  type="button"
                  disabled={pdBusy || !isUnlocked}
                  onClick={() => void handlePowerDown(true)}
                  className="px-2.5 py-1 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 hover:bg-red-500/25 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <XCircle size={12} />
                  <span>{t('walletCancelPowerDownBtn')}</span>
                </button>
              </div>
            )}

            <div>
              <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
                SP (4-week schedule)
              </label>
              <input
                type="number"
                autoComplete="off"
                step="0.001"
                min="0.001"
                value={pdAmountSp}
                onChange={(e) => setPdAmountSp(e.target.value)}
                placeholder="0.000"
                className="w-full surface-input border rounded-xl px-3 py-2 text-xs font-mono outline-none focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <button
              type="button"
              disabled={pdBusy || !isUnlocked}
              onClick={() => void handlePowerDown(false)}
              className="w-full min-h-[38px] py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-on-accent rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {pdBusy && <Loader2 size={14} className="animate-spin" />}
              <span>{t('walletPowerDownBtn')}</span>
            </button>
          </div>
        </div>
      )}

      {subTab === 'delegations' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-[var(--bg-main)]/55 border border-token space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-primary">{t('walletDelegateNewTitle')}</span>
              <span className="font-mono tabular-nums text-cyan-400">
                {snapshot.availableSpToDelegateOrPowerDown.toFixed(2)} SP
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="relative">
                <input
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  value={delTo}
                  onChange={(e) => setDelTo(e.target.value)}
                  placeholder="@delegatee"
                  className="w-full surface-input border rounded-xl pl-3 pr-9 py-2 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  {delToValid === 'checking' && <Loader2 size={14} className="animate-spin text-muted-token" />}
                  {delToValid === 'valid' && <CheckCircle2 size={14} className="text-emerald-400" />}
                  {delToValid === 'invalid' && <AlertTriangle size={14} className="text-red-400" />}
                </span>
              </div>
              <input
                type="number"
                autoComplete="off"
                step="0.001"
                min="0"
                value={delSp}
                onChange={(e) => setDelSp(e.target.value)}
                placeholder="SP amount"
                className="surface-input border rounded-xl px-3 py-2 text-xs font-mono outline-none focus:ring-1 focus:ring-cyan-500"
              />
              <button
                type="button"
                disabled={delBusy || !isUnlocked}
                onClick={() => void handleDelegate(delTo, parseFloat(delSp))}
                className="min-h-[38px] px-4 py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-on-accent rounded-xl text-xs font-bold cursor-pointer"
              >
                {t('walletDelegateSubmitBtn')}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted-token">
              {t('walletOutgoingDelegationsTitle')}
            </div>
            {delLoading ? (
              <div className="py-6 flex justify-center text-cyan-400">
                <Loader2 size={20} className="animate-spin" />
              </div>
            ) : delegations.length === 0 ? (
              <div className="p-4 rounded-xl bg-[var(--bg-main)]/40 border border-subtle-token text-xs text-muted-token text-center">
                {t('walletNoDelegations')}
              </div>
            ) : (
              delegations.map((d) => (
                <div
                  key={d.delegatee}
                  className="p-3 rounded-xl bg-[var(--bg-main)]/55 border border-token flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-primary">@{d.delegatee}</span>
                    <span className="ml-2 font-mono tabular-nums text-cyan-400">
                      {d.spAmount.toFixed(2)} SP
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={delBusy || !isUnlocked}
                    onClick={() => void handleDelegate(d.delegatee, 0)}
                    className="px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 text-[11px] font-bold cursor-pointer"
                  >
                    {t('walletDelegateRevokeBtn')}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
