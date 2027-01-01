import React from 'react';
import { ShieldCheck, Lock, Info } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { AuthType } from '../../../types';
import { SecurityService } from '../../../services/securityService';
import { getModalPreloadHandlers, loadKeysModal } from '../modalLoaders';

export interface PublishAccountSelectorProps {
  authType: AuthType;
  setAuthType: (type: AuthType) => void;
  username: string;
  setUsername: (name: string) => void;
  isVaultInitialized: boolean;
  isUnlocked: boolean;
  vaultAccounts: string[];
  selectedVaultUser: string;
  setSelectedVaultUser: (user: string) => void;
  vaultPin: string;
  setVaultPin: (pin: string) => void;
  initVault: () => void;
  setActiveModal: (modal: any) => void;
  editingPermlink: string | null;
  setEditingPermlink?: (p: string | null) => void;
  setEditingOriginalTitle?: (t: string | null) => void;
  setAllowTitleChangeInEdit?: (v: boolean) => void;
  notify: (msg: string, type?: any) => void;
  t: (key: any) => string;
}

export const PublishAccountSelector: React.FC<PublishAccountSelectorProps> = ({
  authType,
  setAuthType,
  username,
  setUsername,
  isVaultInitialized,
  isUnlocked,
  vaultAccounts,
  selectedVaultUser,
  setSelectedVaultUser,
  vaultPin,
  setVaultPin,
  initVault,
  setActiveModal,
  editingPermlink,
  setEditingPermlink,
  setEditingOriginalTitle,
  setAllowTitleChangeInEdit,
  notify,
  t,
}) => {
  return (
    <>
      {/* Edit Mode Banner */}
      {editingPermlink && (
        <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Lock size={14} className="shrink-0" />
                <span>{t('editModeBannerTitle')}</span>
              </div>
              <p className="text-[11px] text-amber-200/80 leading-relaxed">{t('editModePermlinkLocked')}</p>
              <div className="text-[11px] font-mono text-amber-100/90 bg-black/25 px-2.5 py-1 rounded-lg border border-amber-500/20 truncate">
                @{(authType === 'VAULT' ? selectedVaultUser : username) || '...'}/{editingPermlink}
              </div>
            </div>
            {setEditingPermlink && (
              <button
                type="button"
                onClick={() => {
                  setEditingPermlink(null);
                  setEditingOriginalTitle?.(null);
                  setAllowTitleChangeInEdit?.(false);
                  notify(t('editModeExitedNotify'), 'info');
                }}
                className="shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/30 transition-colors cursor-pointer"
              >
                {t('exitEditModeBtn')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Auth Selector */}
      <div className="flex gap-2 p-1 bg-[var(--bg-main)]/80 rounded-xl border border-[var(--border-color)]">
        <button
          onClick={() => setAuthType('KEYCHAIN')}
          className={cn(
            "flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
            authType === 'KEYCHAIN' ? "bg-[var(--accent-hex)] text-on-accent shadow-sm font-semibold" : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
          )}
        >
          <ShieldCheck size={16} /> Keychain
          {typeof window !== 'undefined' && !(window as any).steem_keychain && (
            <span className="text-[9px] font-normal opacity-60">({t('absent')})</span>
          )}
        </button>
        <button
          onClick={() => setAuthType('VAULT')}
          className={cn(
            "flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer",
            authType === 'VAULT' ? "bg-[var(--accent-hex)] text-on-accent shadow-sm font-semibold" : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
          )}
        >
          <Lock size={16} /> {t('vaultTabLabel')}
        </button>
      </div>

      {authType === 'VAULT' && (
        <div className="space-y-3 p-4 bg-[var(--bg-main)]/50 rounded-xl border border-[var(--border-color)]">
          {!isVaultInitialized ? (
            <div className="space-y-3 text-center py-2">
              <p className="text-xs text-[var(--text-muted)]">{t('vaultNotConfigured')}</p>
              <button
                type="button"
                {...getModalPreloadHandlers(loadKeysModal)}
                onClick={() => setActiveModal('keys')}
                className="text-xs font-bold text-cyan-400 hover:underline cursor-pointer"
              >
                {t('setupVaultBtn')}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className={cn("text-xs flex items-center gap-1.5 font-bold", isUnlocked ? "text-green-400" : "text-amber-400")}>
                  <ShieldCheck size={16} /> {isUnlocked ? t('vaultUnlocked') : t('vaultLocked')}
                </span>
                {isUnlocked && (
                  <button
                    onClick={() => { SecurityService.lock(); setVaultPin(''); }}
                    className="text-[10px] font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                  >
                    {t('lock')}
                  </button>
                )}
              </div>
              {!isUnlocked && (
                <div key="pub-vault-unlock" className="space-y-2">
                  <input
                    key="pub-vault-pin-input"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-form-type="other"
                    value={vaultPin ?? ''}
                    onChange={e => setVaultPin(e.target.value)}
                    className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-2.5 text-xs sm:text-sm outline-none focus:ring-1 focus:ring-cyan-500 text-[var(--text-main)]"
                    placeholder={t('enterPinPlaceholder')}
                  />
                  <button
                    onClick={async () => {
                      try {
                        await SecurityService.unlock(vaultPin);
                        setVaultPin('');
                        initVault();
                      } catch (e: any) {
                        notify(e.message, 'error');
                      }
                    }}
                    className="btn-primary w-full py-2.5 text-xs font-bold shadow-sm"
                  >
                    {t('unlockBtn')}
                  </button>
                </div>
              )}
              {isUnlocked && (
                <div key="pub-vault-select" className="space-y-2">
                  <select
                    value={selectedVaultUser ?? ''}
                    onChange={e => {
                      setSelectedVaultUser(e.target.value);
                      setUsername(e.target.value);
                    }}
                    className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-2.5 text-xs text-[var(--text-main)] outline-none focus:ring-1 focus:ring-cyan-500 transition-all font-mono"
                  >
                    <option key="pub-select-placeholder" value="" className="bg-[var(--bg-card)] text-[var(--text-muted)]">{t('selectAccount')}</option>
                    {vaultAccounts.filter(Boolean).map((acc, idx) => (
                      <option key={`pub-vault-acc-${acc}-${idx}`} value={acc} className="bg-[var(--bg-card)] text-[var(--text-main)] py-1">@{acc}</option>
                    ))}
                  </select>
                  <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-xl text-[11px] text-green-400 flex items-start gap-2">
                    <ShieldCheck size={18} className="shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold mb-0.5">{t('vaultActive')}</p>
                      <p className="opacity-80">{t('vaultActiveDesc')}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {authType === 'KEYCHAIN' && (
        <div className="space-y-3">
          <div>
            <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase mb-1 block">{t('username')}</label>
            <div className="flex gap-2">
              <input
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                value={username || ''}
                onChange={e => setUsername(e.target.value)}
                className="flex-1 bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] rounded-xl px-3 py-2.5 text-xs sm:text-sm outline-none focus:ring-1 focus:ring-cyan-500 transition-all font-mono"
                placeholder={t('username')}
              />
              {(window as any).steem_keychain && !username && (
                <button
                  onClick={() => {
                    (window as any).steem_keychain.requestHandshake(() => {
                      notify(t('keychainDetectedNotify'));
                    });
                  }}
                  className="px-3 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer"
                  title={t('keychainDetectedTitle')}
                >
                  <ShieldCheck size={18} />
                </button>
              )}
            </div>
          </div>

          {!(window as any).steem_keychain && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[10px] text-amber-400 flex items-start gap-2.5">
              <Info size={16} className="shrink-0 mt-0.5" />
              <p className="leading-relaxed">{t('keychainNotFoundWarning')}</p>
            </div>
          )}
        </div>
      )}
    </>
  );
};
