import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import {
  type ActiveSignerMode,
  type ActiveWalletSnapshot,
  type VestingDelegationEntry,
  cleanAccountName,
  isValidSteemAccountFormat,
  checkAccountExists,
  fetchVestingDelegations,
  spToVests,
  broadcastDelegateSp,
} from '../../../services/steem/activeWalletService';
import { useSteemAccountCheck } from './useSteemAccountCheck';
import type { TranslationKey } from '../../../locales';

interface WalletDelegationsPanelProps {
  snapshot: ActiveWalletSnapshot;
  isUnlocked: boolean;
  signerMode: ActiveSignerMode;
  onRefresh: () => Promise<void>;
  confirmDialog: (msg: string) => Promise<boolean>;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: TranslationKey) => string;
}

export const WalletDelegationsPanel: React.FC<WalletDelegationsPanelProps> = ({
  snapshot,
  isUnlocked,
  signerMode,
  onRefresh,
  confirmDialog,
  notify,
  t,
}) => {
  const [delegations, setDelegations] = useState<VestingDelegationEntry[]>([]);
  const [delLoading, setDelLoading] = useState(false);
  const [delTo, setDelTo] = useState('');
  const [delSp, setDelSp] = useState('');
  const [delBusy, setDelBusy] = useState(false);

  const delToValid = useSteemAccountCheck(delTo, {
    excludeUsername: snapshot.username,
    skipIfSelf: false,
  });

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
    void loadDelegations();
  }, [loadDelegations]);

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
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('error');
      notify(msg || t('error'), 'error');
    } finally {
      setDelBusy(false);
    }
  };

  return (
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
            placeholder={t('walletDelegateAmountPlaceholder')}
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
  );
};
