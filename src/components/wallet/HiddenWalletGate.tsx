import React, { useState } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  Lock,
  Unlock,
  KeyRound,
  Plus,
  Trash2,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  ActiveVaultService,
  type ActiveAccountSummary,
} from '../../services/security/activeVaultService';
import { HiddenWalletSystemGateView } from './HiddenWalletSystemGateView';

interface HiddenWalletGateProps {
  accounts: ActiveAccountSummary[];
  selectedAccount: string;
  systemGateUnlocked: boolean;
  onSystemGateUnlocked: () => void;
  onLockSystemGate: () => void;
  onSwitchToKeychain: () => void;
  onSelectAccount: (username: string) => void;
  onAccountsChanged: () => Promise<void>;
  confirmDialog: (msg: string) => Promise<boolean>;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: any) => string;
}

export const HiddenWalletGate: React.FC<HiddenWalletGateProps> = ({
  accounts,
  selectedAccount,
  systemGateUnlocked,
  onSystemGateUnlocked,
  onLockSystemGate,
  onSwitchToKeychain,
  onSelectAccount,
  onAccountsChanged,
  confirmDialog,
  notify,
  t,
}) => {
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(() =>
    ActiveVaultService.hasAcceptedDisclaimer(),
  );
  const [disclaimerChecked, setDisclaimerChecked] = useState(false);

  const [showAddForm, setShowAddForm] = useState(() => accounts.length === 0);
  const [newUser, setNewUser] = useState('');
  const [newWif, setNewWif] = useState('');
  const [showNewWif, setShowNewWif] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [newPinConfirm, setNewPinConfirm] = useState('');
  const [addingBusy, setAddingBusy] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [unlockTarget, setUnlockTarget] = useState<string | null>(null);
  const [unlockPin, setUnlockPin] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  if (!systemGateUnlocked) {
    return (
      <HiddenWalletSystemGateView
        onUnlocked={() => {
          if (ActiveVaultService.hasAcceptedDisclaimer()) {
            setDisclaimerAccepted(true);
          }
          onSystemGateUnlocked();
        }}
        onSwitchToKeychain={onSwitchToKeychain}
        t={t}
      />
    );
  }

  const effectiveDisclaimerAccepted = disclaimerAccepted || ActiveVaultService.hasAcceptedDisclaimer();
  if (!effectiveDisclaimerAccepted) {
    return (
      <div className="p-4 sm:p-6 space-y-4">
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-3">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400 shrink-0">
              <ShieldAlert size={22} />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm sm:text-base font-bold text-primary">
                {t('walletDisclaimerTitle')}
              </h4>
              <p className="text-xs text-secondary leading-relaxed">
                {t('walletDisclaimerBody')}
              </p>
            </div>
          </div>

          <ul className="space-y-1.5 text-xs text-secondary pl-1">
            <li className="flex items-start gap-2">
              <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
              <span>{t('walletDisclaimerRule1')}</span>
            </li>
            <li className="flex items-start gap-2">
              <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
              <span>{t('walletDisclaimerRule2')}</span>
            </li>
            <li className="flex items-start gap-2">
              <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
              <span>{t('walletDisclaimerRule3')}</span>
            </li>
          </ul>
        </div>

        <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg-main)]/60 border border-token cursor-pointer select-none">
          <input
            type="checkbox"
            checked={disclaimerChecked}
            onChange={(e) => setDisclaimerChecked(e.target.checked)}
            className="mt-0.5 accent-[var(--accent)] cursor-pointer"
          />
          <span className="text-xs font-medium text-primary leading-snug">
            {t('walletDisclaimerAcknowledge')}
          </span>
        </label>

        <button
          type="button"
          disabled={!disclaimerChecked}
          onClick={() => {
            ActiveVaultService.setAcceptedDisclaimer(true);
            setDisclaimerAccepted(true);
          }}
          className="w-full min-h-[42px] py-2.5 px-4 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-on-accent rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer"
        >
          {t('walletDisclaimerContinueBtn')}
        </button>
      </div>
    );
  }

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const clean = newUser.trim().replace(/^@+/, '').toLowerCase();
    if (!clean) {
      setAddError(t('walletErrUsernameRequired'));
      return;
    }
    if (!newWif.trim()) {
      setAddError(t('walletErrWifRequired'));
      return;
    }
    if (newPin.trim().length < 4) {
      setAddError(t('walletErrPinTooShort'));
      return;
    }
    if (newPin !== newPinConfirm) {
      setAddError(t('walletErrPinMismatch'));
      return;
    }

    setAddingBusy(true);
    try {
      const check = await ActiveVaultService.verifyActiveWifOnChain(clean, newWif.trim());
      if (!check.valid) {
        const msgMap: Record<string, string> = {
          invalid_wif: t('walletErrInvalidWif'),
          account_not_found: t('walletErrAccountNotFound'),
          is_posting_key: t('walletErrIsPostingKey'),
          is_owner_key: t('walletErrIsOwnerKey'),
          is_memo_key: t('walletErrIsMemoKey'),
          mismatch: t('walletErrKeyMismatch'),
          rpc_error: check.message || t('error'),
        };
        setAddError(msgMap[check.reason] || t('walletErrKeyMismatch'));
        return;
      }

      await ActiveVaultService.addActiveAccount(clean, newWif.trim(), newPin);
      setNewUser('');
      setNewWif('');
      setNewPin('');
      setNewPinConfirm('');
      setShowAddForm(false);
      onSelectAccount(clean);
      await onAccountsChanged();
      notify(t('walletAccountAddedNotify').replace('{user}', clean), 'success');
    } catch (err: any) {
      setAddError(err?.message || t('error'));
    } finally {
      setAddingBusy(false);
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent, username: string) => {
    e.preventDefault();
    setUnlockError(null);
    if (!unlockPin) return;
    setUnlockBusy(true);
    try {
      await ActiveVaultService.unlockActiveAccount(username, unlockPin);
      setUnlockPin('');
      setUnlockTarget(null);
      onSelectAccount(username);
      await onAccountsChanged();
      notify(t('walletAccountUnlockedNotify').replace('{user}', username), 'success');
    } catch {
      setUnlockError(t('walletErrWrongAccountPin'));
    } finally {
      setUnlockBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-amber-300 inline-flex items-center gap-1.5">
          <Unlock size={13} />
          <span>{t('walletSystemGateUnlockedBadge')}</span>
        </span>
        <button
          type="button"
          onClick={onLockSystemGate}
          className="px-2.5 py-1 rounded-lg border border-amber-500/35 text-amber-300 hover:bg-amber-500/15 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Lock size={11} />
          <span>{t('walletSystemGateLockBtn')}</span>
        </button>
      </div>

      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-token">
            {t('walletPerAccountVaultTitle')}
          </h4>
          <p className="text-[11px] text-muted-token">
            {t('walletPerAccountVaultHint')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-on-accent text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Plus size={14} />
          <span>{t('walletAddAccountBtn')}</span>
        </button>
      </div>

      {/* Saved Accounts List */}
      {accounts.length > 0 && (
        <div className="space-y-2">
          {accounts.map((acc) => {
            const isSelected = selectedAccount === acc.username;
            const isUnlockingThis = unlockTarget === acc.username;
            return (
              <div
                key={acc.username}
                className={cn(
                  'p-3 rounded-xl border transition-colors space-y-2.5',
                  isSelected
                    ? 'bg-[rgb(var(--accent-color)/0.08)] border-[var(--accent)]'
                    : 'bg-[var(--bg-main)]/55 border-token',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectAccount(acc.username)}
                    className="flex items-center gap-2 text-left cursor-pointer min-w-0"
                  >
                    <div
                      className={cn(
                        'p-1.5 rounded-lg shrink-0',
                        acc.isUnlocked
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-400',
                      )}
                    >
                      {acc.isUnlocked ? <Unlock size={15} /> : <Lock size={15} />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-primary truncate">
                        @{acc.username}
                      </div>
                      <div className="text-[10px] font-semibold uppercase tracking-wide">
                        {acc.isUnlocked ? (
                          <span className="text-emerald-400">{t('walletStatusUnlocked')}</span>
                        ) : (
                          <span className="text-amber-400">{t('walletStatusLocked')}</span>
                        )}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {acc.isUnlocked ? (
                      <>
                        {!isSelected && (
                          <button
                            type="button"
                            onClick={() => onSelectAccount(acc.username)}
                            className="px-2.5 py-1.5 rounded-lg bg-cyan-600/20 text-cyan-400 hover:bg-cyan-600/30 text-[11px] font-bold cursor-pointer"
                          >
                            {t('setActive')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            ActiveVaultService.lockActiveAccount(acc.username);
                            await onAccountsChanged();
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-token text-muted-token hover:text-amber-400 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Lock size={12} />
                          <span>{t('lock')}</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setUnlockTarget(isUnlockingThis ? null : acc.username);
                          setUnlockPin('');
                          setUnlockError(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-600/30 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound size={12} />
                        <span>{t('unlock')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          await confirmDialog(
                            t('confirmDeleteAccount').replace('{acc}', acc.username),
                          )
                        ) {
                          await ActiveVaultService.removeActiveAccount(acc.username);
                          await onAccountsChanged();
                        }
                      }}
                      className="p-1.5 text-muted-token hover:text-red-400 transition-colors cursor-pointer"
                      title={t('delete')}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {isUnlockingThis && !acc.isUnlocked && (
                  <form
                    autoComplete="off"
                    onSubmit={(e) => void handleUnlockSubmit(e, acc.username)}
                    className="pt-2 border-t border-subtle-token flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="password"
                      value={unlockPin}
                      onChange={(e) => setUnlockPin(e.target.value)}
                      placeholder={t('walletEnterAccountPinPlaceholder').replace('{user}', acc.username)}
                      autoComplete="off"
                      spellCheck={false}
                      data-lpignore="true"
                      data-1p-ignore="true"
                      data-form-type="other"
                      className="flex-1 surface-input border rounded-xl px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
                    />
                    <button
                      type="submit"
                      disabled={unlockBusy || !unlockPin}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-on-accent text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {unlockBusy && <Loader2 size={13} className="animate-spin" />}
                      <span>{t('unlock')}</span>
                    </button>
                    {unlockError && (
                      <p className="text-[11px] text-red-400 sm:col-span-2 w-full">
                        {unlockError}
                      </p>
                    )}
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Financial Account Form */}
      {showAddForm && (
        <form
          autoComplete="off"
          onSubmit={(e) => void handleAddAccount(e)}
          className="p-4 rounded-2xl bg-[var(--bg-main)]/65 border border-token space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-primary flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-cyan-400" />
              <span>{t('walletAddAccountFormTitle')}</span>
            </span>
            {accounts.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-[11px] text-muted-token hover:text-primary cursor-pointer"
              >
                {t('cancel')}
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
                {t('username')}
              </label>
              <input
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                value={newUser}
                onChange={(e) => setNewUser(e.target.value)}
                placeholder="steemusername"
                className="w-full surface-input border rounded-xl px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
                {t('walletActiveWifLabel')}
              </label>
              <div className="relative">
                <input
                  type={showNewWif ? 'text' : 'password'}
                  value={newWif}
                  onChange={(e) => setNewWif(e.target.value)}
                  placeholder="5J..."
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  className="w-full surface-input border rounded-xl pl-3 pr-9 py-2 text-xs font-mono outline-none focus:ring-1 focus:ring-cyan-500"
                />
                <button
                  type="button"
                  onClick={() => setShowNewWif((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-token hover:text-primary cursor-pointer"
                >
                  {showNewWif ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
                  {t('walletNewAccountPinLabel')}
                </label>
                <input
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="••••••"
                  autoComplete="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  className="w-full surface-input border rounded-xl px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
                  {t('walletConfirmPinLabel')}
                </label>
                <input
                  type="password"
                  value={newPinConfirm}
                  onChange={(e) => setNewPinConfirm(e.target.value)}
                  placeholder="••••••"
                  autoComplete="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  className="w-full surface-input border rounded-xl px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
                />
              </div>
            </div>
          </div>

          {addError && (
            <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl px-3 py-2">
              {addError}
            </p>
          )}

          <button
            type="submit"
            disabled={addingBusy}
            className="w-full min-h-[38px] py-2 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-on-accent rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {addingBusy && <Loader2 size={14} className="animate-spin" />}
            <span>{t('walletSaveEncryptedBtn')}</span>
          </button>
        </form>
      )}
    </div>
  );
};
