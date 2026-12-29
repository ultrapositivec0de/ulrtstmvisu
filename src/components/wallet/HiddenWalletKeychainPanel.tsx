import React, { useState } from 'react';
import {
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ArrowRight,
  UserCheck,
  ShieldAlert,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { cleanAccountName, isValidSteemAccountFormat } from '../../services/steem/activeWalletService';

export interface HiddenWalletKeychainPanelProps {
  accounts: string[];
  selectedAccount: string;
  keychainDetected: boolean;
  consentAccepted: boolean;
  onAcceptConsent: () => void;
  onRevokeConsent: () => void;
  onRecheckKeychain: () => void;
  onSelectAccount: (username: string) => void;
  onAddCustomAccount: (username: string) => void;
  onGoToOperations: () => void;
  t: (key: any) => string;
}

export const HiddenWalletKeychainPanel: React.FC<HiddenWalletKeychainPanelProps> = ({
  accounts,
  selectedAccount,
  keychainDetected,
  consentAccepted,
  onAcceptConsent,
  onRevokeConsent,
  onRecheckKeychain,
  onSelectAccount,
  onAddCustomAccount,
  onGoToOperations,
  t,
}) => {
  const [accountInput, setAccountInput] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);

  const handleSubmitAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cleanAccountName(accountInput);
    if (!clean || !isValidSteemAccountFormat(clean)) return;
    onAddCustomAccount(clean);
    onSelectAccount(clean);
    setAccountInput('');
  };

  return (
    <div className="space-y-4">
      <div
        className={cn(
          'p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5 text-xs',
          keychainDetected
            ? 'bg-emerald-500/10 border-emerald-500/30'
            : 'bg-amber-500/10 border-amber-500/30',
        )}
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          {keychainDetected ? (
            <CheckCircle2 size={17} className="text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle size={17} className="text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5 min-w-0">
            <div className="font-bold text-primary">{t('walletSignerKeychain')}</div>
            <p className="text-[11px] text-secondary leading-relaxed">
              {keychainDetected ? t('walletKeychainReadyHint') : t('walletKeychainMissingHint')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRecheckKeychain}
          className="px-2.5 py-1.5 rounded-lg border border-token text-[11px] font-bold text-muted-token hover:text-cyan-400 inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <RefreshCw size={12} />
          <span>{t('refresh')}</span>
        </button>
      </div>

      {/* Keychain Financial Risk Warning & Personal Consent Gate */}
      {!consentAccepted ? (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-3.5">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400 shrink-0">
              <ShieldAlert size={20} />
            </div>
            <div className="space-y-1">
              <h4 className="text-xs sm:text-sm font-bold text-primary">
                {t('walletKeychainRiskTitle')}
              </h4>
              <p className="text-xs text-secondary leading-relaxed">
                {t('walletKeychainRiskDesc')}
              </p>
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg-main)]/70 border border-token cursor-pointer select-none">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 accent-[var(--accent)] cursor-pointer"
            />
            <span className="text-xs font-medium text-primary leading-snug">
              {t('walletKeychainConsentCheckbox')}
            </span>
          </label>

          <button
            type="button"
            disabled={!consentChecked}
            onClick={onAcceptConsent}
            className="w-full min-h-[40px] py-2.5 px-4 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-on-accent rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            {t('walletKeychainConsentConfirmBtn')}
          </button>
        </div>
      ) : (
        <>
          <div className="px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-emerald-400 font-bold inline-flex items-center gap-1.5">
              <CheckCircle2 size={14} />
              <span>{t('walletKeychainConsentAcceptedBadge')}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setConsentChecked(false);
                onRevokeConsent();
              }}
              className="text-[11px] font-semibold text-muted-token hover:text-amber-400 underline cursor-pointer"
            >
              {t('walletKeychainConsentRevokeTitle')}
            </button>
          </div>

          {accounts.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-token">
                {t('walletKeychainAccountLabel')}
              </div>
              <div className="flex flex-wrap gap-2">
                {accounts.map((acc) => {
                  const active = selectedAccount === acc;
                  return (
                    <button
                      key={acc}
                      type="button"
                      onClick={() => onSelectAccount(acc)}
                      className={cn(
                        'px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer',
                        active
                          ? 'bg-[rgb(var(--accent-color)/0.16)] border-[var(--accent)] text-cyan-400'
                          : 'bg-[var(--bg-main)]/55 border-token text-secondary hover:text-primary',
                      )}
                    >
                      <UserCheck size={13} />
                      <span>@{acc}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <form
            autoComplete="off"
            onSubmit={handleSubmitAccount}
            className="p-4 rounded-2xl bg-[var(--bg-main)]/55 border border-token space-y-2.5"
          >
            <label className="text-[10px] font-bold uppercase text-muted-token block">
              {t('walletKeychainAccountLabel')}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                value={accountInput}
                onChange={(e) => setAccountInput(e.target.value)}
                placeholder={t('walletKeychainAccountPlaceholder')}
                className="flex-1 surface-input border rounded-xl px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
              />
              <button
                type="submit"
                disabled={!isValidSteemAccountFormat(accountInput)}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-45 text-on-accent text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <KeyRound size={13} />
                <span>{t('walletKeychainUseAccountBtn')}</span>
              </button>
            </div>
          </form>

          {selectedAccount && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onGoToOperations}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-on-accent text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{t('walletTabOperations')}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

