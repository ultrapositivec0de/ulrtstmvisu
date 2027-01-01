import React from 'react';
import { m, AnimatePresence } from 'motion/react';
import { Lock, Trash2, Plus, Shield, X, Wallet } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SecurityService } from '../../../services/securityService';
import { useModalStore } from '../../../store/modalStore';
import { AuthType } from '../../../types';
import { getModalPreloadHandlers, loadHiddenWalletModal } from '../modalLoaders';

export interface KeysVaultSectionProps {
  authType: AuthType | 'VAULT';
  selectedVaultUser: string;
  setSelectedVaultUser?: (name: string) => void;
  allVaultAccounts: string[];
  allKeychainAccounts: string[];
  isVaultInitialized: boolean;
  isUnlocked: boolean;
  vaultPin: string;
  setVaultPin: (pin: string) => void;
  vaultSetupPin: string;
  setVaultSetupPin: (pin: string) => void;
  showVaultSetup: boolean;
  setShowVaultSetup: (val: boolean) => void;
  newVaultUser: string;
  setNewVaultUser: (val: string) => void;
  newVaultWif: string;
  setNewVaultWif: (val: string) => void;
  initVault: () => void;
  handleSaveNewVaultAccount: () => Promise<void>;
  addKeychainAccount?: (name: string) => void;
  switchIdentity?: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
  notify: (msg: string, type?: any) => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  t: (key: any) => string;
}

export const KeysVaultSection: React.FC<KeysVaultSectionProps> = ({
  authType,
  selectedVaultUser,
  setSelectedVaultUser,
  allVaultAccounts,
  allKeychainAccounts,
  isVaultInitialized,
  isUnlocked,
  vaultPin,
  setVaultPin,
  vaultSetupPin,
  setVaultSetupPin,
  showVaultSetup,
  setShowVaultSetup,
  newVaultUser,
  setNewVaultUser,
  newVaultWif,
  setNewVaultWif,
  initVault,
  handleSaveNewVaultAccount,
  addKeychainAccount,
  switchIdentity,
  notify,
  confirmDialog,
  t,
}) => {
  return (
    <>
      <div className="p-3.5 bg-cyan-500/10 border border-cyan-500/30 rounded-xl text-xs text-cyan-200/90 leading-relaxed">
        <p>{t('vaultWarning')}</p>
      </div>

      {!isVaultInitialized ? (
        <div key="vault-setup-box" className="space-y-4 p-4 bg-[var(--bg-main)]/50 border border-cyan-500/30 rounded-xl">
          <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-widest">{t('pinSetup')}</h3>
          <p className="text-xs text-[var(--text-muted)]">{t('pinSetupDesc')}</p>
          <input
            key="vault-setup-pin-input"
            type="password"
            autoComplete="off"
            spellCheck={false}
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
            value={vaultSetupPin ?? ''}
            onChange={e => setVaultSetupPin(e.target.value)}
            className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-2.5 text-xs sm:text-sm outline-none focus:ring-1 focus:ring-cyan-500 text-[var(--text-main)]"
            placeholder={t('enterNewPin')}
          />
          <button
            onClick={async () => {
              if (vaultSetupPin.length < 4) {
                notify(t('pinShort'), 'error');
                return;
              }
              await SecurityService.setup(vaultSetupPin);
              setVaultSetupPin('');
              initVault();
              notify(t('vaultInit'));
            }}
            className="btn-primary w-full py-2.5 text-xs"
          >
            {t('createVault')}
          </button>
        </div>
      ) : (
        <div key="vault-active-box" className="space-y-4">
          {!isUnlocked ? (
            <div key="vault-unlock-box" className="space-y-4 p-4 bg-[var(--bg-main)]/50 border border-amber-500/30 rounded-xl">
              <h3 className="text-xs font-bold text-amber-400 uppercase tracking-widest">{t('vaultLocked')}</h3>
              <input
                key="vault-unlock-pin-input"
                type="password"
                autoComplete="off"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                data-form-type="other"
                value={vaultPin ?? ''}
                onChange={e => setVaultPin(e.target.value)}
                className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-2.5 text-xs sm:text-sm outline-none focus:ring-1 focus:ring-amber-500 text-[var(--text-main)]"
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
                className="btn-primary w-full py-2.5 text-xs"
              >
                {t('unlockBtn')}
              </button>
            </div>
          ) : (
            <div key="vault-unlocked-box" className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest ml-1">
                  {t('yourAccounts')} ({allVaultAccounts.length})
                </h3>
                <div className="flex gap-2">
                  <button
                    onClick={() => { SecurityService.lock(); initVault(); }}
                    className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
                  >
                    <Lock size={14} /> {t('lock')}
                  </button>
                  <button
                    onClick={() => setShowVaultSetup(!showVaultSetup)}
                    className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                  >
                    {showVaultSetup ? <X size={14} /> : <Plus size={14} />}
                    {showVaultSetup ? t('cancel') : t('addVaultAccount')}
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {showVaultSetup && (
                  <m.div
                    key="keys-vault-setup-form"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-4 bg-[var(--bg-main)]/80 border border-cyan-500/30 rounded-xl space-y-3 mb-4">
                      <p className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">{t('newAccount')}</p>
                      <input
                        type="text"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        data-lpignore="true"
                        data-form-type="other"
                        value={newVaultUser ?? ''}
                        onChange={e => setNewVaultUser(e.target.value)}
                        className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-2.5 text-xs sm:text-sm outline-none focus:ring-1 focus:ring-cyan-500 text-[var(--text-main)]"
                        placeholder={t('usernameNoAt')}
                      />
                      <input
                        type="password"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-form-type="other"
                        value={newVaultWif ?? ''}
                        onChange={e => setNewVaultWif(e.target.value)}
                        className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-xl p-2.5 text-xs sm:text-sm outline-none focus:ring-1 focus:ring-cyan-500 text-[var(--text-main)]"
                        placeholder={t('postingKeyPlaceholder')}
                      />
                      <button
                        onClick={handleSaveNewVaultAccount}
                        className="btn-primary w-full py-2.5 text-xs cursor-pointer"
                      >
                        {t('saveToVault')}
                      </button>
                    </div>
                  </m.div>
                )}
              </AnimatePresence>

              <div className="space-y-2">
                {allVaultAccounts.length > 0 ? (
                  allVaultAccounts.map((acc, idx) => {
                    const isActive = authType === 'VAULT' && acc === (selectedVaultUser || allVaultAccounts[0]);
                    return (
                      <div
                        key={acc || `vault-acc-${idx}`}
                        className={cn(
                          "p-3 bg-[var(--bg-main)]/50 border rounded-xl flex items-center justify-between group transition-colors",
                          isActive ? "border-amber-500/60 shadow-xs" : "border-[var(--border-color)] hover:border-amber-500/30"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0",
                            isActive ? "bg-amber-500/30 text-amber-300 ring-1 ring-amber-500" : "bg-amber-500/20 text-amber-400"
                          )}>
                            {acc[0]?.toUpperCase() || 'V'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-xs sm:text-sm font-bold text-[var(--text-main)]">@{acc}</p>
                              {isActive && (
                                <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold flex items-center gap-1">
                                  ✓ {t('activeAccountBadge')}
                                </span>
                              )}
                            </div>
                            <p className="text-[9px] text-green-400 uppercase tracking-wider font-semibold">{t('protectedByMK')}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            {...getModalPreloadHandlers(loadHiddenWalletModal)}
                            onClick={() => {
                              useModalStore.getState().setActiveModal('hiddenWallet', { targetAccount: acc });
                            }}
                            className="px-2 py-1 text-[10px] font-semibold bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                            title={t('openWalletBtn')}
                          >
                            <Wallet size={11} />
                            <span>{t('wallet')}</span>
                          </button>
                          {addKeychainAccount && !allKeychainAccounts.includes(acc) && (
                            <button
                              type="button"
                              onClick={() => {
                                addKeychainAccount(acc);
                                notify(t('addedToKeychainNotify').replace('{acc}', acc));
                              }}
                              className="px-2 py-1 text-[10px] font-semibold bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                              title={t('addToKeychainTitle').replace('{acc}', acc)}
                            >
                              <Shield size={11} />
                              <span>{t('addToKeychainBtn')}</span>
                            </button>
                          )}
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => {
                                if (switchIdentity) {
                                  switchIdentity(acc, 'VAULT');
                                } else if (setSelectedVaultUser) {
                                  setSelectedVaultUser(acc);
                                }
                                notify(t('saveSuccess'));
                              }}
                              className="px-2.5 py-1 text-xs font-semibold surface-card hover:bg-amber-500/20 text-amber-400 border border-token hover:border-amber-500/40 rounded-lg transition-colors cursor-pointer"
                            >
                              {t('setActive')}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              if (await confirmDialog(t('confirmDeleteAccount').replace('{acc}', acc))) {
                                await SecurityService.deleteAccount(acc);
                                initVault();
                              }
                            }}
                            className="p-1.5 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20 transition-colors cursor-pointer"
                            title={t('delete')}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 border border-dashed border-[var(--border-color)] rounded-xl text-center">
                    <p className="text-xs text-[var(--text-muted)]">{t('vaultEmpty')}</p>
                  </div>
                )}
              </div>

              <div className="pt-2">
                <button
                  onClick={async () => {
                    if (await confirmDialog(t('confirmResetVault'))) {
                      await SecurityService.clearAll();
                      initVault();
                    }
                  }}
                  className="text-xs text-red-400 hover:text-red-300 underline cursor-pointer"
                >
                  {t('resetVault')}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
