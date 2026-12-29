import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShieldAlert,
  KeyRound,
  ArrowLeftRight,
  Send,
  UserPlus,
  RefreshCw,
  Lock,
  Loader2,
} from 'lucide-react';
import { BaseModal } from '../modals/BaseModal';
import { cn } from '../../lib/utils';
import {
  ActiveVaultService,
  type ActiveAccountSummary,
} from '../../services/security/activeVaultService';
import {
  type ActiveSignerMode,
  cleanAccountName,
  isSteemKeychainAvailable,
  fetchActiveWalletSnapshot,
  type ActiveWalletSnapshot,
} from '../../services/steem/activeWalletService';
import { HiddenWalletGate } from './HiddenWalletGate';
import { HiddenWalletKeychainPanel } from './HiddenWalletKeychainPanel';
import { WalletTransfersAndSpTab } from './ops/WalletTransfersAndSpTab';
import { SteemDexPanel } from './dex/SteemDexPanel';
import { AccountCreatorPanel } from './accounts/AccountCreatorPanel';

export interface HiddenWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentKeychainUser?: string;
  keychainAccounts?: string[];
  initialTargetAccount?: string;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  t: (key: any) => string;
}

type WalletTab = 'vault' | 'ops' | 'dex' | 'accounts';

function readStoredKeychainAccounts(): string[] {
  if (typeof window === 'undefined') return [];
  const out: string[] = [];
  try {
    const raw = window.localStorage.getItem('steem_keychain_accounts');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const clean = cleanAccountName(String(item || ''));
          if (clean) out.push(clean);
        }
      }
    }
    const single = cleanAccountName(window.localStorage.getItem('steem_username') || '');
    if (single) out.push(single);
  } catch {
    // ignore storage errors
  }
  return out;
}

export const HiddenWalletModal: React.FC<HiddenWalletModalProps> = ({
  isOpen,
  onClose,
  currentKeychainUser = '',
  keychainAccounts = [],
  initialTargetAccount = '',
  notify,
  confirmDialog,
  t,
}) => {
  const [activeTab, setActiveTab] = useState<WalletTab>('vault');
  const [signerMode, setSignerMode] = useState<ActiveSignerMode>('KEYCHAIN');
  const [systemGateUnlocked, setSystemGateUnlocked] = useState<boolean>(() =>
    ActiveVaultService.isSystemGateUnlocked(),
  );
  const [keychainConsentAccepted, setKeychainConsentAccepted] = useState<boolean>(() =>
    ActiveVaultService.hasAcceptedKeychainConsent(),
  );
  const [accounts, setAccounts] = useState<ActiveAccountSummary[]>([]);
  const [customKeychainAccounts, setCustomKeychainAccounts] = useState<string[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [snapshot, setSnapshot] = useState<ActiveWalletSnapshot | null>(null);
  const [loadingSnap, setLoadingSnap] = useState(false);
  const [keychainDetected, setKeychainDetected] = useState<boolean>(() => isSteemKeychainAvailable());

  const mergedKeychainAccounts = useMemo(() => {
    const seen = new Set<string>();
    const merged: string[] = [];
    const pushClean = (raw?: string) => {
      const clean = cleanAccountName(raw || '');
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        merged.push(clean);
      }
    };
    pushClean(currentKeychainUser);
    pushClean(initialTargetAccount);
    for (const acc of keychainAccounts) pushClean(acc);
    for (const acc of customKeychainAccounts) pushClean(acc);
    for (const acc of readStoredKeychainAccounts()) pushClean(acc);
    return merged;
  }, [currentKeychainUser, initialTargetAccount, keychainAccounts, customKeychainAccounts]);

  const recheckKeychain = useCallback(() => {
    setKeychainDetected(isSteemKeychainAvailable());
  }, []);

  const loadAccounts = useCallback(async () => {
    const list = await ActiveVaultService.listActiveAccounts();
    setAccounts(list);
    return list;
  }, []);

  const loadSnapshot = useCallback(async (user: string) => {
    const clean = cleanAccountName(user);
    if (!clean) {
      setSnapshot(null);
      return;
    }
    setLoadingSnap(true);
    try {
      const snap = await fetchActiveWalletSnapshot(clean);
      setSnapshot(snap);
    } catch {
      setSnapshot(null);
    } finally {
      setLoadingSnap(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    recheckKeychain();
    setSystemGateUnlocked(ActiveVaultService.isSystemGateUnlocked());
    setKeychainConsentAccepted(ActiveVaultService.hasAcceptedKeychainConsent());
    const timer = setTimeout(recheckKeychain, 450);

    const initialize = async () => {
      const list = await loadAccounts();
      if (cancelled) return;
      const kcAvail = isSteemKeychainAvailable();
      setKeychainDetected(kcAvail);

      const cleanTarget = cleanAccountName(initialTargetAccount);
      const cleanCurrentKc = cleanAccountName(currentKeychainUser);

      // Default to safer Steem Keychain mode unless the developer system gate is actively unlocked
      if (ActiveVaultService.isSystemGateUnlocked() && list.length > 0) {
        const hasVaultMatch = cleanTarget && list.some((a) => a.username === cleanTarget);
        setSignerMode('ACTIVE_VAULT');
        setSelectedAccount((prev) => {
          if (cleanTarget && hasVaultMatch) return cleanTarget;
          if (cleanTarget) return cleanTarget;
          if (prev && list.some((a) => a.username === prev)) return prev;
          const unlocked = list.find((a) => a.isUnlocked);
          return unlocked?.username || list[0]?.username || cleanCurrentKc || '';
        });
      } else {
        setSignerMode('KEYCHAIN');
        setSelectedAccount((prev) => cleanTarget || prev || cleanCurrentKc || mergedKeychainAccounts[0] || list[0]?.username || '');
      }
    };

    void initialize();
    const unsub = ActiveVaultService.subscribe(() => {
      setSystemGateUnlocked(ActiveVaultService.isSystemGateUnlocked());
      void loadAccounts();
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      unsub();
    };
  }, [isOpen, initialTargetAccount, currentKeychainUser, mergedKeychainAccounts, loadAccounts, recheckKeychain]);

  useEffect(() => {
    if (isOpen && selectedAccount) {
      void loadSnapshot(selectedAccount);
    } else if (!selectedAccount) {
      setSnapshot(null);
    }
  }, [isOpen, selectedAccount, loadSnapshot]);

  // Lock all decrypted Active keys on page hide and wipe developer system gate on modal close
  useEffect(() => {
    if (!isOpen) {
      ActiveVaultService.lockSystemGate();
      setSystemGateUnlocked(false);
      return;
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        ActiveVaultService.lockAllActiveAccounts();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isOpen]);

  const activeEntry = accounts.find((a) => a.username === selectedAccount) || null;
  const isSelectedUnlocked = Boolean(activeEntry?.isUnlocked);
  const canSign =
    signerMode === 'KEYCHAIN'
      ? Boolean(selectedAccount) && keychainConsentAccepted
      : systemGateUnlocked && isSelectedUnlocked;

  const handleSwitchSignerMode = (nextMode: ActiveSignerMode) => {
    setSignerMode(nextMode);
    if (nextMode === 'KEYCHAIN') {
      recheckKeychain();
      if (!selectedAccount || !mergedKeychainAccounts.includes(selectedAccount)) {
        const cleanTarget = cleanAccountName(initialTargetAccount);
        const cleanCurrentKc = cleanAccountName(currentKeychainUser);
        setSelectedAccount(cleanTarget || cleanCurrentKc || mergedKeychainAccounts[0] || accounts[0]?.username || '');
      }
      if (!keychainConsentAccepted) {
        setActiveTab('vault');
      }
    } else {
      if (!ActiveVaultService.isSystemGateUnlocked()) {
        setActiveTab('vault');
      }
      setSelectedAccount((prev) => {
        if (prev && accounts.some((a) => a.username === prev)) return prev;
        const unlocked = accounts.find((a) => a.isUnlocked);
        return unlocked?.username || accounts[0]?.username || '';
      });
    }
  };

  const handleClose = () => {
    ActiveVaultService.lockSystemGate();
    setSystemGateUnlocked(false);
    setActiveTab('vault');
    onClose();
  };

  const tabs: Array<{ id: WalletTab; label: string; icon: React.ComponentType<{ size?: number }> }> = [
    { id: 'vault', label: t('walletTabVault'), icon: KeyRound },
    { id: 'ops', label: t('walletTabOperations'), icon: Send },
    { id: 'dex', label: t('walletTabDex'), icon: ArrowLeftRight },
    { id: 'accounts', label: t('walletTabAccounts'), icon: UserPlus },
  ];

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleClose}
      size="xl"
      icon={ShieldAlert}
      title={t('walletModalTitle')}
      subtitle={t('walletModalSubtitle')}
      modalKey="modal-hidden-active-wallet"
      bodyClassName="p-0 flex flex-col flex-1 overflow-hidden"
      headerRight={
        signerMode === 'ACTIVE_VAULT' && (systemGateUnlocked || accounts.some((a) => a.isUnlocked)) ? (
          <button
            type="button"
            onClick={() => {
              ActiveVaultService.lockSystemGate();
              setSystemGateUnlocked(false);
              setActiveTab('vault');
            }}
            className="px-2.5 py-1.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Lock size={13} />
            <span className="hidden sm:inline">{t('walletLockAllBtn')}</span>
          </button>
        ) : undefined
      }
    >
      {/* Signer Mode Bar */}
      <div className="px-3 sm:px-6 py-2 bg-[var(--bg-main)]/80 border-b border-subtle-token flex flex-wrap items-center justify-between gap-2 shrink-0">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-token">
          {t('walletSignerModeLabel')}
        </span>
        <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-[var(--bg-sidebar)] border border-token">
          <button
            type="button"
            onClick={() => handleSwitchSignerMode('ACTIVE_VAULT')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer',
              signerMode === 'ACTIVE_VAULT'
                ? 'bg-cyan-600 text-on-accent'
                : 'text-muted-token hover:text-primary',
            )}
          >
            <Lock size={12} />
            <span>{t('walletSignerActiveVault')}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchSignerMode('KEYCHAIN')}
            className={cn(
              'px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer',
              signerMode === 'KEYCHAIN'
                ? 'bg-cyan-600 text-on-accent'
                : 'text-muted-token hover:text-primary',
            )}
          >
            <KeyRound size={12} />
            <span>{t('walletSignerKeychain')}</span>
            <span
              className={cn(
                'w-1.5 h-1.5 rounded-full',
                keychainDetected ? 'bg-emerald-400' : 'bg-amber-400',
              )}
            />
          </button>
        </div>
      </div>

      {/* Top Tabs */}
      <div className="flex border-b border-[var(--border-color)] bg-[var(--bg-main)]/60 overflow-x-auto no-scrollbar shrink-0 px-2 sm:px-4">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (signerMode === 'ACTIVE_VAULT') {
                  ActiveVaultService.touchSystemGate();
                  if (selectedAccount) {
                    ActiveVaultService.touchActiveSession(selectedAccount);
                  }
                }
                setActiveTab(tab.id);
              }}
              className={cn(
                'px-3 sm:px-4 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer',
                active
                  ? 'border-cyan-500 text-cyan-400 bg-cyan-500/5'
                  : 'border-transparent text-muted-token hover:text-primary',
              )}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Account Balance Header */}
      {selectedAccount && (signerMode === 'KEYCHAIN' ? keychainConsentAccepted : systemGateUnlocked) && (
        <div className="px-4 sm:px-6 py-2.5 bg-[var(--bg-sidebar)]/70 border-b border-subtle-token flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
            {signerMode === 'KEYCHAIN' && mergedKeychainAccounts.length > 1 ? (
              <select
                value={selectedAccount}
                onChange={(e) => setSelectedAccount(e.target.value)}
                className="font-sans font-bold text-cyan-400 surface-input border rounded-lg px-2 py-0.5 text-xs outline-none cursor-pointer"
              >
                {mergedKeychainAccounts.map((acc) => (
                  <option key={acc} value={acc}>
                    @{acc}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-sans font-bold text-cyan-400">@{selectedAccount}</span>
            )}
            {snapshot ? (
              <>
                <span className="text-primary">{snapshot.steemBalance.toFixed(3)} STEEM</span>
                <span className="text-emerald-400">{snapshot.sbdBalance.toFixed(3)} SBD</span>
                <span className="text-muted-token">{snapshot.ownSp.toFixed(1)} SP</span>
              </>
            ) : loadingSnap ? (
              <Loader2 size={13} className="animate-spin text-muted-token" />
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => selectedAccount && void loadSnapshot(selectedAccount)}
            disabled={loadingSnap}
            className="text-muted-token hover:text-cyan-400 inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw size={12} className={cn(loadingSnap && 'animate-spin')} />
          </button>
        </div>
      )}

      {/* Body Content */}
      <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar flex-1">
        {activeTab === 'vault' &&
          (signerMode === 'KEYCHAIN' ? (
            <HiddenWalletKeychainPanel
              accounts={mergedKeychainAccounts}
              selectedAccount={selectedAccount}
              keychainDetected={keychainDetected}
              consentAccepted={keychainConsentAccepted}
              onAcceptConsent={() => {
                ActiveVaultService.setAcceptedKeychainConsent(true);
                setKeychainConsentAccepted(true);
              }}
              onRevokeConsent={() => {
                ActiveVaultService.setAcceptedKeychainConsent(false);
                setKeychainConsentAccepted(false);
              }}
              onRecheckKeychain={recheckKeychain}
              onSelectAccount={setSelectedAccount}
              onAddCustomAccount={(acc) => {
                setCustomKeychainAccounts((prev) => (prev.includes(acc) ? prev : [...prev, acc]));
              }}
              onGoToOperations={() => setActiveTab('ops')}
              t={t}
            />
          ) : (
            <HiddenWalletGate
              accounts={accounts}
              selectedAccount={selectedAccount}
              systemGateUnlocked={systemGateUnlocked}
              onSystemGateUnlocked={() => {
                setSystemGateUnlocked(true);
                void loadAccounts();
              }}
              onLockSystemGate={() => {
                ActiveVaultService.lockSystemGate();
                setSystemGateUnlocked(false);
              }}
              onSwitchToKeychain={() => handleSwitchSignerMode('KEYCHAIN')}
              onSelectAccount={setSelectedAccount}
              onAccountsChanged={async () => {
                await loadAccounts();
              }}
              confirmDialog={confirmDialog}
              notify={notify}
              t={t}
            />
          ))}

        {activeTab !== 'vault' && signerMode === 'ACTIVE_VAULT' && !systemGateUnlocked && (
          <div className="p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center space-y-3">
            <Lock size={24} className="mx-auto text-amber-400" />
            <p className="text-xs text-secondary leading-relaxed max-w-md mx-auto">
              {t('walletSystemGateLockedBanner')}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('vault')}
                className="px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-500/35 text-amber-300 text-xs font-bold cursor-pointer"
              >
                {t('walletTabVault')}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleSwitchSignerMode('KEYCHAIN');
                  setActiveTab('vault');
                }}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-on-accent text-xs font-bold cursor-pointer"
              >
                {t('walletSystemGateUseKeychainBtn')}
              </button>
            </div>
          </div>
        )}

        {activeTab !== 'vault' && signerMode === 'KEYCHAIN' && !keychainConsentAccepted && (
          <div className="p-6 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center space-y-3">
            <ShieldAlert size={24} className="mx-auto text-amber-400" />
            <p className="text-xs text-secondary leading-relaxed max-w-md mx-auto">
              {t('walletKeychainConsentRequiredHint')}
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('vault')}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-on-accent text-xs font-bold cursor-pointer"
            >
              {t('walletTabVault')}
            </button>
          </div>
        )}

        {activeTab !== 'vault' &&
          (signerMode === 'KEYCHAIN' ? keychainConsentAccepted : systemGateUnlocked) &&
          !snapshot && (
          <div className="p-8 text-center space-y-2 text-xs text-muted-token">
            {loadingSnap ? (
              <Loader2 size={22} className="animate-spin mx-auto text-cyan-400" />
            ) : (
              <p>
                {signerMode === 'KEYCHAIN'
                  ? t('walletSelectOrEnterKeychainHint')
                  : t('walletSelectOrAddAccountHint')}
              </p>
            )}
          </div>
        )}

        {activeTab === 'ops' &&
          snapshot &&
          (signerMode === 'KEYCHAIN' ? keychainConsentAccepted : systemGateUnlocked) && (
          <WalletTransfersAndSpTab
            snapshot={snapshot}
            isUnlocked={canSign}
            signerMode={signerMode}
            onRefresh={() => loadSnapshot(snapshot.username)}
            confirmDialog={confirmDialog}
            notify={notify}
            t={t}
          />
        )}

        {activeTab === 'dex' &&
          snapshot &&
          (signerMode === 'KEYCHAIN' ? keychainConsentAccepted : systemGateUnlocked) && (
          <SteemDexPanel
            snapshot={snapshot}
            isUnlocked={canSign}
            signerMode={signerMode}
            onRefresh={() => loadSnapshot(snapshot.username)}
            confirmDialog={confirmDialog}
            notify={notify}
            t={t}
          />
        )}

        {activeTab === 'accounts' &&
          snapshot &&
          (signerMode === 'KEYCHAIN' ? keychainConsentAccepted : systemGateUnlocked) && (
          <AccountCreatorPanel
            snapshot={snapshot}
            isUnlocked={canSign}
            signerMode={signerMode}
            onRefresh={() => loadSnapshot(snapshot.username)}
            confirmDialog={confirmDialog}
            notify={notify}
            t={t}
          />
        )}
      </div>
    </BaseModal>
  );
};
