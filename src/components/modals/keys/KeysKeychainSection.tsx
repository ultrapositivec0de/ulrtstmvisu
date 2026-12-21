import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Key, Trash2, Plus, Shield, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { AuthType } from '../../../types';

export interface KeysKeychainSectionProps {
  username: string;
  setUsername: (name: string) => void;
  authType: AuthType | 'VAULT';
  selectedVaultUser: string;
  allKeychainAccounts: string[];
  allVaultAccounts: string[];
  showAddKeychain: boolean;
  setShowAddKeychain: (val: boolean) => void;
  newKeychainInput: string;
  setNewKeychainInput: (val: string) => void;
  handleAddKeychainAccount: () => void;
  removeKeychainAccount?: (name: string) => void;
  switchIdentity?: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
  notify: (msg: string, type?: any) => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  t: (key: any) => string;
}

export const KeysKeychainSection: React.FC<KeysKeychainSectionProps> = ({
  username,
  setUsername,
  authType,
  selectedVaultUser,
  allKeychainAccounts,
  allVaultAccounts,
  showAddKeychain,
  setShowAddKeychain,
  newKeychainInput,
  setNewKeychainInput,
  handleAddKeychainAccount,
  removeKeychainAccount,
  switchIdentity,
  notify,
  confirmDialog,
  t,
}) => {
  return (
    <>
      {/* 1. Global Active Signing Method Selector */}
      <div className="p-4 bg-[var(--bg-main)]/80 border border-[var(--border-color)] rounded-xl space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-1.5">
            <Key size={13} className="text-cyan-400" />
            {t('signingMethod')}
          </span>
          <span className="text-[10px] font-semibold text-cyan-300">
            {authType === 'VAULT' ? `🔑 @${selectedVaultUser || allVaultAccounts[0] || 'Vault'}` : `🛡️ @${username || allKeychainAccounts[0] || 'Keychain'}`}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              const target = username || allKeychainAccounts[0] || '';
              if (switchIdentity) switchIdentity(target, 'KEYCHAIN');
            }}
            className={cn(
              "flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer",
              authType !== 'VAULT'
                ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/60 shadow-sm"
                : "bg-[var(--bg-card)] text-muted-token border-[var(--border-color)] hover:bg-[var(--bg-card)]/80 hover:text-primary"
            )}
          >
            <Shield size={14} className={authType !== 'VAULT' ? "text-cyan-400" : "text-muted-token"} />
            <span>{t('signingWithKeychain')}</span>
            {authType !== 'VAULT' && <span className="text-[9px] px-1.5 py-0.2 rounded bg-cyan-500/30 font-bold ml-1">✓</span>}
          </button>
          <button
            type="button"
            onClick={() => {
              const target = selectedVaultUser || allVaultAccounts[0] || '';
              if (switchIdentity) switchIdentity(target, 'VAULT');
            }}
            className={cn(
              "flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer",
              authType === 'VAULT'
                ? "bg-amber-500/20 text-amber-300 border-amber-500/60 shadow-sm"
                : "bg-[var(--bg-card)] text-muted-token border-[var(--border-color)] hover:bg-[var(--bg-card)]/80 hover:text-primary"
            )}
          >
            <Key size={14} className={authType === 'VAULT' ? "text-amber-400" : "text-muted-token"} />
            <span>{t('signingWithVault')}</span>
            {authType === 'VAULT' && <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/30 font-bold ml-1">✓</span>}
          </button>
        </div>
      </div>

      {/* 2. Keychain Accounts Multi-Management Section */}
      <div className="p-4 bg-[var(--bg-main)]/70 border border-[var(--border-color)] rounded-xl space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-1.5">
            <Shield size={13} className="text-cyan-400" />
            {t('keychainAccounts')} ({allKeychainAccounts.length})
          </label>
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-semibold text-[var(--text-muted)] bg-[var(--bg-card)] border border-[var(--border-color)] px-2 py-0.5 rounded-full">
              {(typeof window !== 'undefined' && (window as any).steem_keychain) ? t('keychainReadyBadge') : t('notificationsAndReaderBadge')}
            </span>
            <button
              type="button"
              onClick={() => setShowAddKeychain(!showAddKeychain)}
              className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
            >
              {showAddKeychain ? <X size={14} /> : <Plus size={14} />}
              <span>{showAddKeychain ? t('cancel') : t('addKeychainAccount')}</span>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {showAddKeychain && (
            <motion.div
              key="keys-keychain-add-form"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="p-3 bg-[var(--bg-card)]/90 border border-cyan-500/40 rounded-xl space-y-2 mb-2">
                <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">{t('addKeychainAccount')}</span>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-bold text-sm">@</span>
                    <input
                      autoFocus
                      type="text"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      data-lpignore="true"
                      data-form-type="other"
                      value={newKeychainInput}
                      onChange={(e) => setNewKeychainInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddKeychainAccount();
                        if (e.key === 'Escape') setShowAddKeychain(false);
                      }}
                      placeholder={t('usernameNoAt')}
                      className="w-full bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl pl-7 pr-3 py-2 text-xs sm:text-sm outline-none focus:ring-1 focus:ring-cyan-500 text-cyan-400 font-bold placeholder:text-[var(--text-muted)]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddKeychainAccount}
                    className="btn-primary px-4 py-2 text-xs shrink-0 cursor-pointer"
                  >
                    {t('save')}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="space-y-2">
          {allKeychainAccounts.length > 0 ? (
            allKeychainAccounts.map((acc) => {
              const isActive = authType !== 'VAULT' && acc === username;
              return (
                <div
                  key={`kc-acc-row-${acc}`}
                  className={cn(
                    "p-3 bg-[var(--bg-main)]/50 border rounded-xl flex items-center justify-between group transition-colors",
                    isActive ? "border-cyan-500/60 shadow-xs" : "border-[var(--border-color)] hover:border-cyan-500/30"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0",
                      isActive ? "bg-cyan-500/30 text-cyan-300 ring-1 ring-cyan-500" : "bg-cyan-500/10 text-cyan-400"
                    )}>
                      {acc[0]?.toUpperCase() || 'U'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs sm:text-sm font-bold text-[var(--text-main)]">@{acc}</p>
                        {isActive && (
                          <span className="text-[9px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold flex items-center gap-1">
                            ✓ {t('activeAccountBadge')}
                          </span>
                        )}
                      </div>
                      <p className="text-[9px] text-[var(--text-muted)] font-medium">{t('signingWithKeychain')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => {
                          if (switchIdentity) {
                            switchIdentity(acc, 'KEYCHAIN');
                          } else {
                            setUsername(acc);
                          }
                          notify(t('saveSuccess'));
                        }}
                        className="px-2.5 py-1 text-xs font-semibold surface-card hover:bg-cyan-500/20 text-cyan-400 border border-token hover:border-cyan-500/40 rounded-lg transition-colors cursor-pointer"
                      >
                        {t('setActive')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        if (await confirmDialog(t('removeKeychainAccountConfirm').replace('{acc}', acc))) {
                          removeKeychainAccount?.(acc);
                        }
                      }}
                      className="p-1.5 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20 transition-colors cursor-pointer"
                      title={t('delete')}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-4 border border-dashed border-[var(--border-color)] rounded-xl text-center">
              <p className="text-xs text-[var(--text-muted)]">{t('usernameDesc')}</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
