import React, { useState } from 'react';
import {
  ShieldAlert,
  Lock,
  KeyRound,
  AlertTriangle,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { ActiveVaultService } from '../../services/security/activeVaultService';

interface HiddenWalletSystemGateViewProps {
  onUnlocked: () => void;
  onSwitchToKeychain: () => void;
  t: (key: any) => string;
}

export const HiddenWalletSystemGateView: React.FC<HiddenWalletSystemGateViewProps> = ({
  onUnlocked,
  onSwitchToKeychain,
  t,
}) => {
  const isConfigured = ActiveVaultService.isSystemGateConfigured();
  const [showDevBox, setShowDevBox] = useState(true);
  const [showOptionalPassSetup, setShowOptionalPassSetup] = useState(false);

  // Existing gate unlock state
  const [passcode, setPasscode] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // First-run developer setup state (only available when no build-time VITE_WALLET_SYSTEM_GATE_HASH or local verifier is set)
  const [devAckChecked, setDevAckChecked] = useState(false);
  const [newPass, setNewPass] = useState('');
  const [newPassConfirm, setNewPassConfirm] = useState('');
  const [setupBusy, setSetupBusy] = useState(false);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!passcode.trim()) return;
    setUnlockBusy(true);
    try {
      const ok = await ActiveVaultService.unlockSystemGate(passcode);
      if (!ok) {
        setErrorMsg(t('walletSystemGateErrWrongPasscode'));
        return;
      }
      ActiveVaultService.setAcceptedDisclaimer(true);
      setPasscode('');
      onUnlocked();
    } catch {
      setErrorMsg(t('walletSystemGateErrWrongPasscode'));
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleTestSessionUnlock = () => {
    setErrorMsg(null);
    if (!devAckChecked) return;
    try {
      ActiveVaultService.setAcceptedDisclaimer(true);
      ActiveVaultService.unlockLocalTestSession();
      onUnlocked();
    } catch {
      setErrorMsg(t('error'));
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!devAckChecked) return;
    if (newPass.trim().length < 6) {
      setErrorMsg(t('walletSystemGateErrTooShort'));
      return;
    }
    if (newPass !== newPassConfirm) {
      setErrorMsg(t('walletSystemGateErrMismatch'));
      return;
    }
    setSetupBusy(true);
    try {
      await ActiveVaultService.configureLocalSystemGatePasscode(newPass);
      ActiveVaultService.setAcceptedDisclaimer(true);
      setNewPass('');
      setNewPassConfirm('');
      onUnlocked();
    } catch {
      setErrorMsg(t('error'));
    } finally {
      setSetupBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Main Audit Lock Notice */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400 shrink-0">
            <ShieldAlert size={22} />
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-primary flex items-center gap-1.5">
              <Lock size={14} className="text-amber-400 shrink-0" />
              <span>{t('walletSystemGateTitle')}</span>
            </h4>
            <p className="text-xs text-secondary leading-relaxed">
              {t('walletSystemGateDesc')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSwitchToKeychain}
          className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-on-accent text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <KeyRound size={14} />
          <span>{t('walletSystemGateUseKeychainBtn')}</span>
        </button>
      </div>

      {/* Developer / Personal Unlock Box */}
      <div className="rounded-2xl bg-[var(--bg-main)]/60 border border-token overflow-hidden">
        <button
          type="button"
          onClick={() => setShowDevBox((p) => !p)}
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-[var(--bg-card)]/40 transition-colors cursor-pointer"
        >
          <span className="text-xs font-bold text-muted-token uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-cyan-400" />
            <span>{t('walletSystemGateDevSectionTitle')}</span>
          </span>
          <Lock size={13} className="text-muted-token shrink-0" />
        </button>

        {showDevBox && (
          <div className="p-4 pt-2 border-t border-subtle-token space-y-3">
            {isConfigured ? (
              <form autoComplete="off" onSubmit={(e) => void handleUnlockSubmit(e)} className="space-y-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
                    {t('walletSystemGatePasscodeLabel')}
                  </label>
                  <input
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder={t('walletSystemGatePasscodePlaceholder')}
                    autoComplete="off"
                    spellCheck={false}
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-form-type="other"
                    className="w-full surface-input border rounded-xl px-3 py-2.5 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl px-3 py-2">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={unlockBusy || !passcode.trim()}
                  className="w-full min-h-[40px] py-2 px-4 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 hover:bg-amber-500/25 disabled:opacity-45 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {unlockBusy ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />}
                  <span>{t('walletSystemGateUnlockBtn')}</span>
                </button>
              </form>
            ) : (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/20 flex items-start gap-2 text-[11px] text-secondary leading-relaxed">
                  <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
                  <span>{t('walletSystemGateSetupNotice')}</span>
                </div>

                <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[var(--bg-card)]/50 border border-token cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={devAckChecked}
                    onChange={(e) => setDevAckChecked(e.target.checked)}
                    className="mt-0.5 accent-[var(--accent)] cursor-pointer"
                  />
                  <span className="text-xs text-primary leading-snug">
                    {t('walletSystemGateSetupConfirmLabel')}
                  </span>
                </label>

                <button
                  type="button"
                  disabled={!devAckChecked}
                  onClick={handleTestSessionUnlock}
                  className="w-full min-h-[40px] py-2 px-4 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 hover:bg-amber-500/25 disabled:opacity-45 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ShieldCheck size={14} />
                  <span>{t('walletSystemGateTestUnlockBtn')}</span>
                </button>

                <div className="pt-1 border-t border-subtle-token">
                  <button
                    type="button"
                    onClick={() => setShowOptionalPassSetup((p) => !p)}
                    className="text-[11px] font-medium text-muted-token hover:text-primary transition-colors cursor-pointer"
                  >
                    {t('walletSystemGateOptionalPassToggle')}
                  </button>
                </div>

                {showOptionalPassSetup && (
                  <form autoComplete="off" onSubmit={(e) => void handleSetupSubmit(e)} className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] font-bold uppercase text-muted-token block mb-1">
                          {t('walletSystemGateNewPassLabel')}
                        </label>
                        <input
                          type="password"
                          value={newPass}
                          onChange={(e) => setNewPass(e.target.value)}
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
                          value={newPassConfirm}
                          onChange={(e) => setNewPassConfirm(e.target.value)}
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

                    <button
                      type="submit"
                      disabled={setupBusy || !devAckChecked || newPass.trim().length < 6}
                      className="w-full min-h-[38px] py-2 px-4 rounded-xl bg-[var(--bg-card)] border border-token text-primary hover:border-amber-500/40 disabled:opacity-45 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {setupBusy ? <Loader2 size={14} className="animate-spin" /> : <Lock size={14} />}
                      <span>{t('walletSystemGateSetupBtn')}</span>
                    </button>
                  </form>
                )}

                {errorMsg && (
                  <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/25 rounded-xl px-3 py-2">
                    {errorMsg}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
