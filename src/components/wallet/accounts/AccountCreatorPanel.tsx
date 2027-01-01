import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  KeyRound,
  Download,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { saveFileNatively } from '../../../utils/fileSaver';
import {
  type ActiveSignerMode,
  type ActiveWalletSnapshot,
  type AccountAuthorityKeys,
  cleanAccountName,
  isValidSteemAccountFormat,
  checkAccountExists,
  broadcastClaimAccount,
  broadcastCreateClaimedAccount,
  broadcastAccountCreate,
} from '../../../services/steem/activeWalletService';
import {
  type GeneratedSteemKeyBundle,
  generateLocalSteemKeyBundle,
  extractPublicAuthorityKeys,
  formatKeyBundleAsText,
  formatKeyBundleAsJson,
} from '../../../services/steem/accountKeygenService';

import type { TranslationKey } from '../../../locales';

interface AccountCreatorPanelProps {
  snapshot: ActiveWalletSnapshot;
  isUnlocked: boolean;
  signerMode?: ActiveSignerMode;
  onRefresh: () => Promise<void>;
  confirmDialog: (msg: string) => Promise<boolean>;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: TranslationKey) => string;
}

export const AccountCreatorPanel: React.FC<AccountCreatorPanelProps> = ({
  snapshot,
  isUnlocked,
  signerMode = 'ACTIVE_VAULT',
  onRefresh,
  confirmDialog,
  notify,
  t,
}) => {
  const [claimingAct, setClaimingAct] = useState(false);

  const [newAccName, setNewAccName] = useState('');
  const [nameAvailability, setNameAvailability] = useState<'idle' | 'invalid' | 'checking' | 'available' | 'taken'>('idle');
  const [creationMethod, setCreationMethod] = useState<'act' | 'fee'>(() =>
    snapshot.pendingClaimedAccounts > 0 ? 'act' : 'fee',
  );
  const [keygenMode, setKeygenMode] = useState<'local' | 'manual'>('local');

  const [bundle, setBundle] = useState<GeneratedSteemKeyBundle | null>(null);
  const [backupConfirmed, setBackupConfirmed] = useState(false);

  const [manualKeys, setManualKeys] = useState<AccountAuthorityKeys>({
    ownerPublicKey: '',
    activePublicKey: '',
    postingPublicKey: '',
    memoPublicKey: '',
  });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const clean = cleanAccountName(newAccName);
    setBundle(null);
    setBackupConfirmed(false);
    if (!clean) {
      setNameAvailability('idle');
      return;
    }
    if (!isValidSteemAccountFormat(clean)) {
      setNameAvailability('invalid');
      return;
    }
    setNameAvailability('checking');
    const timer = setTimeout(() => {
      void checkAccountExists(clean)
        .then((exists) => setNameAvailability(exists ? 'taken' : 'available'))
        .catch(() => setNameAvailability('idle'));
    }, 380);
    return () => clearTimeout(timer);
  }, [newAccName]);

  const handleClaimAct = async () => {
    if (!isUnlocked) return notify(t('walletErrAccountLocked'), 'error');
    if (!(await confirmDialog(t('walletActConfirmClaim')))) return;
    setClaimingAct(true);
    try {
      await broadcastClaimAccount(snapshot.username, '0.000 STEEM', signerMode);
      notify(t('walletTxSuccessNotify'), 'success');
      await onRefresh();
    } catch (err: any) {
      notify(err?.message || t('error'), 'error');
    } finally {
      setClaimingAct(false);
    }
  };

  const handleGenerateKeys = () => {
    const clean = cleanAccountName(newAccName);
    if (!isValidSteemAccountFormat(clean)) {
      return notify(t('walletErrInvalidNewAccountName'), 'error');
    }
    const generated = generateLocalSteemKeyBundle(clean);
    setBundle(generated);
    setBackupConfirmed(false);
  };

  const handleDownloadBackup = async (fmt: 'txt' | 'json') => {
    if (!bundle) return;
    const text = fmt === 'txt' ? formatKeyBundleAsText(bundle) : formatKeyBundleAsJson(bundle);
    const mime = fmt === 'txt' ? 'text/plain;charset=utf-8' : 'application/json;charset=utf-8';
    const ok = await saveFileNatively(
      new Blob([text], { type: mime }),
      `steem-keys-${bundle.accountName}.${fmt}`,
      mime,
    );
    if (ok) notify(t('walletKeygenBackupSavedNotify'), 'success');
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked) return notify(t('walletErrAccountLocked'), 'error');
    const clean = cleanAccountName(newAccName);
    if (nameAvailability !== 'available') {
      return notify(t('walletErrAccountNameUnavailable'), 'error');
    }

    let pubKeys: AccountAuthorityKeys;
    if (keygenMode === 'local') {
      if (!bundle || bundle.accountName !== clean) {
        return notify(t('walletKeygenGenerateFirst'), 'error');
      }
      if (!backupConfirmed) {
        return notify(t('walletKeygenConfirmBackupRequired'), 'error');
      }
      pubKeys = extractPublicAuthorityKeys(bundle);
    } else {
      pubKeys = manualKeys;
    }

    if (creationMethod === 'act' && snapshot.pendingClaimedAccounts <= 0) {
      return notify(t('walletActNoneAvailable'), 'error');
    }

    const confirmText =
      creationMethod === 'act'
        ? `${t('walletCreateAccountActBtn')} @${clean}?`
        : `${t('walletCreateAccountFeeBtn')} @${clean} (${snapshot.accountCreationFeeSteem})?`;
    if (!(await confirmDialog(confirmText))) return;

    setCreating(true);
    try {
      if (creationMethod === 'act') {
        await broadcastCreateClaimedAccount(
          {
            creator: snapshot.username,
            newAccountName: clean,
            keys: pubKeys,
          },
          signerMode,
        );
      } else {
        await broadcastAccountCreate(
          {
            creator: snapshot.username,
            newAccountName: clean,
            fee: snapshot.accountCreationFeeSteem,
            keys: pubKeys,
          },
          signerMode,
        );
      }
      setNewAccName('');
      setBundle(null);
      setBackupConfirmed(false);
      notify(t('walletAccountCreatedNotify').replace('{user}', clean), 'success');
      await onRefresh();
    } catch (err: any) {
      notify(err?.message || t('error'), 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* ACT Claim Card */}
      <div className="p-4 rounded-2xl bg-[var(--bg-main)]/55 border border-token flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-primary flex items-center gap-1.5">
            <ShieldCheck size={15} className="text-purple-400" />
            <span>{t('walletActSectionTitle')}</span>
          </div>
          <p className="text-[11px] text-muted-token mt-0.5">
            {t('walletActCountLabel')}: <strong className="text-purple-400 font-mono">{snapshot.pendingClaimedAccounts}</strong>
            {' · '}
            RC: <strong className="font-mono">{snapshot.rcPct !== null ? `${snapshot.rcPct.toFixed(1)}%` : '—'}</strong>
          </p>
        </div>
        <button
          type="button"
          disabled={claimingAct || !isUnlocked}
          onClick={() => void handleClaimAct()}
          className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-on-accent text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {claimingAct && <Loader2 size={13} className="animate-spin" />}
          <span>{t('walletActClaimBtn')}</span>
        </button>
      </div>

      {/* Create New Account Form */}
      <form
        autoComplete="off"
        onSubmit={(e) => void handleCreateAccount(e)}
        className="p-4 rounded-2xl bg-[var(--bg-main)]/55 border border-token space-y-3"
      >
        <div className="text-xs font-bold text-primary flex items-center gap-1.5">
          <UserPlus size={15} className="text-cyan-400" />
          <span>{t('walletCreateAccountTitle')}</span>
        </div>

        <div>
          <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
            {t('walletNewAccountNameLabel')}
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
              value={newAccName}
              onChange={(e) => setNewAccName(e.target.value)}
              placeholder="newsteemuser"
              className="w-full surface-input border rounded-xl pl-3 pr-9 py-2 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2">
              {nameAvailability === 'checking' && <Loader2 size={14} className="animate-spin text-muted-token" />}
              {nameAvailability === 'available' && <CheckCircle2 size={14} className="text-emerald-400" />}
              {(nameAvailability === 'taken' || nameAvailability === 'invalid') && (
                <AlertTriangle size={14} className="text-red-400" />
              )}
            </span>
          </div>
          {nameAvailability === 'taken' && (
            <p className="text-[11px] text-red-400 mt-1">{t('walletNameTakenHint')}</p>
          )}
          {nameAvailability === 'invalid' && (
            <p className="text-[11px] text-amber-400 mt-1">{t('walletNameInvalidHint')}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setCreationMethod('act')}
            className={cn(
              'py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors',
              creationMethod === 'act'
                ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.14)] text-primary'
                : 'border-token text-muted-token',
            )}
          >
            {t('walletCreateMethodAct')} ({snapshot.pendingClaimedAccounts})
          </button>
          <button
            type="button"
            onClick={() => setCreationMethod('fee')}
            className={cn(
              'py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-colors',
              creationMethod === 'fee'
                ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.14)] text-primary'
                : 'border-token text-muted-token',
            )}
          >
            {t('walletCreateMethodFee')} ({snapshot.accountCreationFeeSteem})
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-[var(--bg-card)]/60 p-1 rounded-xl border border-token">
          <button
            type="button"
            onClick={() => setKeygenMode('local')}
            className={cn(
              'py-1.5 rounded-lg text-xs font-bold cursor-pointer',
              keygenMode === 'local' ? 'bg-cyan-600 text-on-accent' : 'text-muted-token hover:text-primary',
            )}
          >
            {t('walletKeygenModeLocal')}
          </button>
          <button
            type="button"
            onClick={() => setKeygenMode('manual')}
            className={cn(
              'py-1.5 rounded-lg text-xs font-bold cursor-pointer',
              keygenMode === 'manual' ? 'bg-cyan-600 text-on-accent' : 'text-muted-token hover:text-primary',
            )}
          >
            {t('walletKeygenModeManual')}
          </button>
        </div>

        {keygenMode === 'local' ? (
          <div className="space-y-2.5 p-3 rounded-xl bg-[var(--bg-card)]/55 border border-subtle-token">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-secondary">{t('walletKeygenPublicOnlyNote')}</span>
              <button
                type="button"
                disabled={nameAvailability !== 'available'}
                onClick={handleGenerateKeys}
                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-on-accent text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <KeyRound size={13} />
                <span>{t('walletKeygenGenerateBtn')}</span>
              </button>
            </div>

            {bundle && (
              <div className="space-y-2 pt-2 border-t border-subtle-token">
                <div className="text-[11px] font-mono break-all bg-[var(--bg-main)] p-2 rounded-lg border border-subtle-token">
                  <div className="text-muted-token">Master: <span className="text-amber-400">{bundle.masterPassword}</span></div>
                  <div className="text-muted-token mt-1">Owner STM: <span className="text-primary">{bundle.keys.owner.publicKey}</span></div>
                  <div className="text-muted-token">Active STM: <span className="text-primary">{bundle.keys.active.publicKey}</span></div>
                  <div className="text-muted-token">Posting STM: <span className="text-primary">{bundle.keys.posting.publicKey}</span></div>
                  <div className="text-muted-token">Memo STM: <span className="text-primary">{bundle.keys.memo.publicKey}</span></div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadBackup('txt')}
                    className="px-2.5 py-1.5 rounded-lg border border-token text-xs font-bold text-cyan-400 hover:bg-cyan-500/10 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download size={13} />
                    <span>.TXT</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadBackup('json')}
                    className="px-2.5 py-1.5 rounded-lg border border-token text-xs font-bold text-cyan-400 hover:bg-cyan-500/10 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download size={13} />
                    <span>.JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(formatKeyBundleAsText(bundle));
                      notify(t('copySuccess'), 'success');
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-token text-xs font-bold text-secondary hover:text-primary inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy size={13} />
                    <span>{t('copy')}</span>
                  </button>
                </div>

                <label className="flex items-start gap-2 text-xs text-primary cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={backupConfirmed}
                    onChange={(e) => setBackupConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[var(--accent)]"
                  />
                  <span>{t('walletKeygenBackupCheckbox')}</span>
                </label>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {(
              [
                ['ownerPublicKey', 'Owner Public Key (STM...)'],
                ['activePublicKey', 'Active Public Key (STM...)'],
                ['postingPublicKey', 'Posting Public Key (STM...)'],
                ['memoPublicKey', 'Memo Public Key (STM...)'],
              ] as const
            ).map(([field, placeholder]) => (
              <input
                key={field}
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                value={manualKeys[field]}
                onChange={(e) => setManualKeys((prev) => ({ ...prev, [field]: e.target.value }))}
                placeholder={placeholder}
                className="w-full surface-input border rounded-xl px-3 py-2 text-xs font-mono outline-none focus:ring-1 focus:ring-cyan-500"
              />
            ))}
          </div>
        )}

        <button
          type="submit"
          disabled={creating || !isUnlocked}
          className="w-full min-h-[40px] py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-on-accent rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {creating ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
          <span>
            {creationMethod === 'act' ? t('walletCreateAccountActBtn') : t('walletCreateAccountFeeBtn')}
          </span>
        </button>
      </form>
    </div>
  );
};
