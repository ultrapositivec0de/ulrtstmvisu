import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  AVAILABLE_LANGUAGES,
  LANG_LEGACY_STORAGE_KEY,
  LANG_MODE_STORAGE_KEY,
  LANG_STORAGE_KEY,
  detectDeviceLanguage,
  getLocaleRevision,
  getTranslation,
  isLocaleLoaded,
  loadLocale,
  normalizeLanguageTag,
  saveLanguagePreference,
  subscribeLocaleLoaded,
  syncDocumentLanguage,
  type Language,
  type LanguagePreferenceMode,
  type TranslationKey,
} from '../locales';
import { useEditorStore } from '../store/editorStore';
import { cacheActiveLocaleInSw } from '../services/pwa/swBridge';

const SUPPORTED_LANG_CODES = AVAILABLE_LANGUAGES.map((item) => item.code);

function resolveSupportedLanguage(rawLang: string): Language {
  return normalizeLanguageTag(rawLang, SUPPORTED_LANG_CODES) || 'uk';
}

/**
 * Helper for non-React services and store actions to translate using the active locale.
 */
export function getCurrentTranslation(key: TranslationKey): string {
  const currentLang = resolveSupportedLanguage(useEditorStore.getState().currentLang);
  return getTranslation(currentLang, key);
}

export interface UseTranslationResult {
  t: (key: TranslationKey) => string;
  lang: Language;
  langMode: LanguagePreferenceMode;
  setLang: (nextSelection: Language) => void;
}

/**
 * Single hook for reading and updating active UI locale without prop drilling `t` / `lang`.
 */
export function useTranslation(): UseTranslationResult {
  const rawLang = useEditorStore((s) => s.currentLang);
  const langMode = useEditorStore((s) => s.langMode);
  const localeRev = useSyncExternalStore(subscribeLocaleLoaded, getLocaleRevision, getLocaleRevision);
  const lang = useMemo(() => resolveSupportedLanguage(rawLang), [rawLang]);

  const setLang = useCallback((nextSelection: Language) => {
    const resolved = saveLanguagePreference(nextSelection, SUPPORTED_LANG_CODES);
    const apply = () => {
      const store = useEditorStore.getState();
      store.setCurrentLang(resolved.lang);
      store.setLangMode(resolved.mode);
    };
    if (isLocaleLoaded(resolved.lang)) {
      apply();
    } else {
      void loadLocale(resolved.lang)
        .then(apply)
        .catch(() => apply());
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey) => {
      void localeRev;
      return getTranslation(lang, key);
    },
    [lang, localeRev],
  );

  return useMemo(
    () => ({ t, lang, langMode, setLang }),
    [t, lang, langMode, setLang],
  );
}

/**
 * One-time bootstrap hook (mount in App root) that keeps <html lang>, localStorage,
 * and automatic browser language switching synchronized with the store.
 */
export function useLanguageSync(): void {
  const rawLang = useEditorStore((s) => s.currentLang);
  const langMode = useEditorStore((s) => s.langMode);
  const lang = useMemo(() => resolveSupportedLanguage(rawLang), [rawLang]);

  useEffect(() => {
    if (!isLocaleLoaded(lang)) {
      void loadLocale(lang).catch(() => {});
    }
    syncDocumentLanguage(lang);
    cacheActiveLocaleInSw(lang);
    try {
      localStorage.setItem(LANG_MODE_STORAGE_KEY, langMode);
      localStorage.setItem(LANG_LEGACY_STORAGE_KEY, lang);
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang, langMode]);

  useEffect(() => {
    if (langMode !== 'auto' || typeof window === 'undefined') return;
    const handleBrowserLangChange = () => {
      const detected = detectDeviceLanguage(undefined, SUPPORTED_LANG_CODES);
      const apply = () => useEditorStore.getState().setCurrentLang(detected.lang);
      if (isLocaleLoaded(detected.lang)) {
        apply();
      } else {
        void loadLocale(detected.lang)
          .then(apply)
          .catch(() => apply());
      }
    };
    window.addEventListener('languagechange', handleBrowserLangChange);
    return () => {
      window.removeEventListener('languagechange', handleBrowserLangChange);
    };
  }, [langMode]);
}
