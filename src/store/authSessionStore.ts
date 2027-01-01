import { create } from 'zustand';
import type { AuthType } from '../types';

export const ACCOUNT_PROMPT_SEEN_KEY = 'steem_account_prompt_seen';

function cleanHandle(raw: string): string {
  return (raw || '').trim().replace(/^@/, '').toLowerCase();
}

function loadInitialAuthType(): AuthType | 'VAULT' {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('steem_auth_type');
    if (saved === 'VAULT' || saved === 'KEYCHAIN') {
      return saved;
    }
    if (!(window as any).steem_keychain) {
      return 'VAULT';
    }
    return 'KEYCHAIN';
  }
  return 'KEYCHAIN';
}

function loadInitialKeychainAccounts(): string[] {
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem('steem_keychain_accounts');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return Array.from(new Set(parsed.map((a: string) => cleanHandle(a)).filter(Boolean)));
        }
      }
    } catch {
      // ignore JSON parse error
    }
    const cur = cleanHandle(localStorage.getItem('steem_username') || '');
    return cur ? [cur] : [];
  }
  return [];
}

function loadInitialUsername(): string {
  if (typeof window !== 'undefined') {
    return cleanHandle(localStorage.getItem('steem_username') || '');
  }
  return '';
}

function loadInitialShowAccountPrompt(): boolean {
  if (typeof window !== 'undefined') {
    if (localStorage.getItem(ACCOUNT_PROMPT_SEEN_KEY) === 'true') return false;
    if (localStorage.getItem('steem_username')) return false;
    try {
      const saved = localStorage.getItem('steem_keychain_accounts');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return false;
      }
    } catch {
      // ignore JSON parse error
    }
    return true;
  }
  return true;
}

/**
 * Stores ONLY public / UI session metadata.
 * Private Posting/Active/Owner keys, PINs, and encrypted API secrets MUST stay
 * isolated in SecurityService / separate IndexedDB containers.
 */
export interface AuthSessionStoreState {
  authType: AuthType | 'VAULT';
  username: string;
  selectedVaultUser: string;
  keychainAccounts: string[];
  showAccountPrompt: boolean;
  isVaultInitialized: boolean;
  vaultAccounts: string[];
  isUnlocked: boolean;

  setAuthType: (typeOrFn: (AuthType | 'VAULT') | ((prev: AuthType | 'VAULT') => AuthType | 'VAULT')) => void;
  setUsername: (nameOrFn: string | ((prev: string) => string)) => void;
  setSelectedVaultUser: (userOrFn: string | ((prev: string) => string)) => void;
  addKeychainAccount: (newAcc: string) => void;
  removeKeychainAccount: (accToRemove: string) => void;
  setShowAccountPrompt: (showOrFn: boolean | ((prev: boolean) => boolean)) => void;
  setIsVaultInitialized: (initialized: boolean) => void;
  setVaultAccounts: (accounts: string[]) => void;
  setIsUnlocked: (unlocked: boolean) => void;
  switchIdentity: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
}

export const useAuthSessionStore = create<AuthSessionStoreState>((set, get) => ({
  authType: loadInitialAuthType(),
  username: loadInitialUsername(),
  selectedVaultUser: '',
  keychainAccounts: loadInitialKeychainAccounts(),
  showAccountPrompt: loadInitialShowAccountPrompt(),
  isVaultInitialized: false,
  vaultAccounts: [],
  isUnlocked: false,

  setAuthType: (typeOrFn) =>
    set((state) => {
      const next = typeof typeOrFn === 'function' ? typeOrFn(state.authType) : typeOrFn;
      if (typeof window !== 'undefined') {
        localStorage.setItem('steem_auth_type', next);
      }
      return { authType: next };
    }),

  addKeychainAccount: (newAcc) => {
    const clean = cleanHandle(newAcc);
    if (!clean) return;
    set((state) => {
      if (state.keychainAccounts.includes(clean)) return state;
      const next = [...state.keychainAccounts, clean];
      if (typeof window !== 'undefined') {
        localStorage.setItem('steem_keychain_accounts', JSON.stringify(next));
      }
      return { keychainAccounts: next };
    });
  },

  removeKeychainAccount: (accToRemove) => {
    const clean = cleanHandle(accToRemove);
    set((state) => {
      const nextAccounts = state.keychainAccounts.filter((a) => a !== clean);
      if (typeof window !== 'undefined') {
        localStorage.setItem('steem_keychain_accounts', JSON.stringify(nextAccounts));
      }
      let nextUsername = state.username;
      if (state.username === clean) {
        nextUsername = nextAccounts[0] || '';
        if (typeof window !== 'undefined') {
          if (nextUsername) {
            localStorage.setItem('steem_username', nextUsername);
          } else {
            localStorage.removeItem('steem_username');
          }
          localStorage.setItem(ACCOUNT_PROMPT_SEEN_KEY, 'true');
        }
      }
      return { keychainAccounts: nextAccounts, username: nextUsername };
    });
  },

  setUsername: (nameOrFn) => {
    const current = get().username;
    const rawNext = typeof nameOrFn === 'function' ? nameOrFn(current) : nameOrFn;
    const cleanVal = cleanHandle(rawNext);
    if (typeof window !== 'undefined') {
      if (cleanVal) {
        localStorage.setItem('steem_username', cleanVal);
      } else {
        localStorage.removeItem('steem_username');
      }
    }
    set({ username: cleanVal });
    if (cleanVal) {
      get().addKeychainAccount(cleanVal);
    }
  },

  setSelectedVaultUser: (userOrFn) =>
    set((state) => ({
      selectedVaultUser:
        typeof userOrFn === 'function' ? userOrFn(state.selectedVaultUser) : userOrFn,
    })),

  setShowAccountPrompt: (showOrFn) =>
    set((state) => {
      const next = typeof showOrFn === 'function' ? showOrFn(state.showAccountPrompt) : showOrFn;
      if (!next && typeof window !== 'undefined') {
        localStorage.setItem(ACCOUNT_PROMPT_SEEN_KEY, 'true');
      }
      return { showAccountPrompt: next };
    }),

  setIsVaultInitialized: (isVaultInitialized) => set({ isVaultInitialized }),
  setVaultAccounts: (vaultAccounts) => set({ vaultAccounts }),
  setIsUnlocked: (isUnlocked) => set({ isUnlocked }),

  switchIdentity: (user, type) => {
    const clean = cleanHandle(user);
    if (type === 'KEYCHAIN') {
      get().setAuthType('KEYCHAIN');
      if (typeof window !== 'undefined') {
        localStorage.removeItem('steem_prefer_vault');
        localStorage.setItem('steem_auth_type', 'KEYCHAIN');
      }
      if (clean) {
        get().setUsername(clean);
      }
    } else {
      get().setAuthType('VAULT');
      if (typeof window !== 'undefined') {
        localStorage.setItem('steem_prefer_vault', 'true');
        localStorage.setItem('steem_auth_type', 'VAULT');
      }
      if (clean) {
        set({ selectedVaultUser: clean });
      }
    }
  },
}));
