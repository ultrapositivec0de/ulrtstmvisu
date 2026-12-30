import React, { useState } from 'react';
import { Send, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  type ActiveSignerMode,
  type ActiveWalletSnapshot,
  cleanAccountName,
  isValidSteemAccountFormat,
  checkAccountExists,
  broadcastTransfer,
} from '../../../services/steem/activeWalletService';
import { useSteemAccountCheck } from './useSteemAccountCheck';
import type { TranslationKey } from '../../../locales';

interface WalletTransferFormProps {
  snapshot: ActiveWalletSnapshot;
  isUnlocked: boolean;
  signerMode: ActiveSignerMode;
  onRefresh: () => Promise<void>;
  confirmDialog: (msg: string) => Promise<boolean>;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: TranslationKey) => string;
}

export const WalletTransferForm: React.FC<WalletTransferFormProps> = ({
  snapshot,
  isUnlocked,
  signerMode,
  onRefresh,
  confirmDialog,
  notify,
  t,
}) => {
  const [txAsset, setTxAsset] = useState<'STEEM' | 'SBD'>('STEEM');
  const [txTo, setTxTo] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txMemo, setTxMemo] = useState('');
  const [txBusy, setTxBusy] = useState(false);

  const txToValid = useSteemAccountCheck(txTo);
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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('error');
      notify(msg || t('error'), 'error');
    } finally {
      setTxBusy(false);
    }
  };

  return (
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
  );
};
