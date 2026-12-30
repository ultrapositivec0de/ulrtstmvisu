import React, { useState, useEffect } from 'react';
import { Zap, ArrowDownCircle, CheckCircle2, AlertTriangle, Loader2, XCircle } from 'lucide-react';
import {
  type ActiveSignerMode,
  type ActiveWalletSnapshot,
  cleanAccountName,
  isValidSteemAccountFormat,
  checkAccountExists,
  spToVests,
  broadcastPowerUp,
  broadcastPowerDown,
} from '../../../services/steem/activeWalletService';
import { useSteemAccountCheck } from './useSteemAccountCheck';
import type { TranslationKey } from '../../../locales';

interface WalletPowerOpsPanelProps {
  snapshot: ActiveWalletSnapshot;
  isUnlocked: boolean;
  signerMode: ActiveSignerMode;
  onRefresh: () => Promise<void>;
  confirmDialog: (msg: string) => Promise<boolean>;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: TranslationKey) => string;
}

export const WalletPowerOpsPanel: React.FC<WalletPowerOpsPanelProps> = ({
  snapshot,
  isUnlocked,
  signerMode,
  onRefresh,
  confirmDialog,
  notify,
  t,
}) => {
  const [puTo, setPuTo] = useState(snapshot.username);
  const [puAmount, setPuAmount] = useState('');
  const [puBusy, setPuBusy] = useState(false);

  const [pdAmountSp, setPdAmountSp] = useState('');
  const [pdBusy, setPdBusy] = useState(false);

  useEffect(() => {
    setPuTo(snapshot.username);
  }, [snapshot.username]);

  const puToValid = useSteemAccountCheck(puTo, {
    excludeUsername: snapshot.username,
    skipIfSelf: true,
  });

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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('error');
      notify(msg || t('error'), 'error');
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('error');
      notify(msg || t('error'), 'error');
    } finally {
      setPdBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
  );
};
