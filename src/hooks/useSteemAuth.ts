import { useState, useEffect, useCallback } from 'react';
import { SecurityService } from '../services/securityService';
import {
  ACCOUNT_PROMPT_SEEN_KEY,
  useAuthSessionStore,
} from '../store/authSessionStore';
import { readRawPexelsKey } from '../services/security/rawMediaKeysStorage';

/**
 * Auth orchestrator combining non-secret session state (`useAuthSessionStore`)
 * with isolated credential/API-key operations in `SecurityService`.
 */
export function useSteemAuth() {
  const authType = useAuthSessionStore((s) => s.authType);
  const setAuthType = useAuthSessionStore((s) => s.setAuthType);
  const keychainAccounts = useAuthSessionStore((s) => s.keychainAccounts);
  const addKeychainAccount = useAuthSessionStore((s) => s.addKeychainAccount);
  const removeKeychainAccount = useAuthSessionStore((s) => s.removeKeychainAccount);
  const username = useAuthSessionStore((s) => s.username);
  const setUsername = useAuthSessionStore((s) => s.setUsername);
  const selectedVaultUser = useAuthSessionStore((s) => s.selectedVaultUser);
  const setSelectedVaultUser = useAuthSessionStore((s) => s.setSelectedVaultUser);
  const showAccountPrompt = useAuthSessionStore((s) => s.showAccountPrompt);
  const setShowAccountPrompt = useAuthSessionStore((s) => s.setShowAccountPrompt);
  const isVaultInitialized = useAuthSessionStore((s) => s.isVaultInitialized);
  const setIsVaultInitialized = useAuthSessionStore((s) => s.setIsVaultInitialized);
  const vaultAccounts = useAuthSessionStore((s) => s.vaultAccounts);
  const setVaultAccounts = useAuthSessionStore((s) => s.setVaultAccounts);
  const isUnlocked = useAuthSessionStore((s) => s.isUnlocked);
  const setIsUnlocked = useAuthSessionStore((s) => s.setIsUnlocked);
  const switchIdentity = useAuthSessionStore((s) => s.switchIdentity);

  // Sensitive ephemeral values stay strictly local (never placed in global UI stores).
  const [vaultPin, setVaultPin] = useState('');
  const [pexelsApiKey, setPexelsApiKey] = useState<string | null>(null);
  const [pixabayApiKey, setPixabayApiKey] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('steem_pixabay_key');
    }
    return null;
  });
  const [unsplashAccessKey, setUnsplashAccessKey] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('steem_unsplash_access_key');
    }
    return null;
  });

  const activeUser = authType === 'VAULT' ? (selectedVaultUser || username) : username;

  const initVault = useCallback(async () => {
    const initialized = await SecurityService.isInitialized();
    const session = useAuthSessionStore.getState();
    session.setIsVaultInitialized(initialized);
    session.setIsUnlocked(!SecurityService.isLocked());

    const accounts = await SecurityService.getAccounts();
    const usernames = Array.from(new Set(accounts.map((a) => a.username)));
    session.setVaultAccounts(usernames);

    if (usernames.length > 0) {
      const firstUser = usernames[0];
      session.setSelectedVaultUser((prev) => prev || firstUser);
      if (typeof window !== 'undefined') {
        localStorage.setItem(ACCOUNT_PROMPT_SEEN_KEY, 'true');
      }
      session.setShowAccountPrompt(false);
    }

    const rawPxKey = readRawPexelsKey();
    if (rawPxKey) {
      setPexelsApiKey(rawPxKey);
    } else {
      const pxKey = await SecurityService.getPexelsKey();
      if (pxKey) setPexelsApiKey(pxKey);
    }
    const encryptedPixabay = await SecurityService.getApiKey('pixabay');
    if (encryptedPixabay) setPixabayApiKey(encryptedPixabay);
    const encryptedUnsplashAccess = await SecurityService.getApiKey('unsplashAccess');
    if (encryptedUnsplashAccess) setUnsplashAccessKey(encryptedUnsplashAccess);
  }, []);

  useEffect(() => {
    useAuthSessionStore.getState().setIsUnlocked(!SecurityService.isLocked());
    Promise.resolve()
      .then(() => initVault())
      .catch((err) => {
        console.warn('Vault initialization skipped:', err);
      });

    const handleKeychainReady = () => {
      if ((window as any).steem_keychain) {
        useAuthSessionStore.getState().setAuthType((prev) =>
          prev === 'VAULT' && !localStorage.getItem('steem_prefer_vault') ? 'KEYCHAIN' : prev,
        );
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('steem_keychain_ready', handleKeychainReady);
      window.addEventListener('load', handleKeychainReady);
    }

    let checkAttempts = 0;
    const keychainInterval = setInterval(() => {
      checkAttempts++;
      if (typeof window !== 'undefined' && (window as any).steem_keychain) {
        handleKeychainReady();
        clearInterval(keychainInterval);
      }
      if (checkAttempts > 25) {
        clearInterval(keychainInterval);
      }
    }, 100);

    SecurityService.setStatusCallback((unlocked) => {
      useAuthSessionStore.getState().setIsUnlocked(unlocked);
    });

    return () => {
      clearInterval(keychainInterval);
      if (typeof window !== 'undefined') {
        window.removeEventListener('steem_keychain_ready', handleKeychainReady);
        window.removeEventListener('load', handleKeychainReady);
      }
      SecurityService.setStatusCallback(() => {});
    };
  }, [initVault]);

  return {
    authType,
    setAuthType,
    username,
    setUsername,
    selectedVaultUser,
    setSelectedVaultUser,
    showAccountPrompt,
    setShowAccountPrompt,
    vaultPin,
    setVaultPin,
    isVaultInitialized,
    setIsVaultInitialized,
    vaultAccounts,
    setVaultAccounts,
    isUnlocked,
    setIsUnlocked,
    pexelsApiKey,
    setPexelsApiKey,
    pixabayApiKey,
    setPixabayApiKey,
    unsplashAccessKey,
    setUnsplashAccessKey,
    activeUser,
    initVault,
    keychainAccounts,
    addKeychainAccount,
    removeKeychainAccount,
    switchIdentity,
  };
}
export type UseSteemAuthReturn = ReturnType<typeof useSteemAuth>;
