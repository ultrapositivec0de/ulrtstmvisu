export type LanguagePreferenceMode = 'auto' | 'manual';

export const LANG_STORAGE_KEY = 'steem_lang';
export const LANG_LEGACY_STORAGE_KEY = 'steem_language';
export const LANG_MODE_STORAGE_KEY = 'steem_lang_mode';

export const DEFAULT_SUPPORTED_LANGUAGE_CODES = ['uk', 'en', 'es', 'ko'] as const;

const LANGUAGE_ALIASES: Record<string, string> = {
  ua: 'uk',
  ukr: 'uk',
  kr: 'ko',
  kor: 'ko',
  eng: 'en',
  spa: 'es',
};

export interface DeviceLanguageDetectionResult {
  lang: string;
  matchedTag: string | null;
  isFallback: boolean;
}

export interface InitialLanguageResolution {
  lang: string;
  mode: LanguagePreferenceMode;
  detected: DeviceLanguageDetectionResult;
}

export function normalizeLanguageTag(
  rawTag?: string | null,
  supportedCodes: readonly string[] = DEFAULT_SUPPORTED_LANGUAGE_CODES,
): string | null {
  if (!rawTag || typeof rawTag !== 'string') return null;
  const cleaned = rawTag.trim().toLowerCase();
  if (!cleaned) return null;

  if (supportedCodes.includes(cleaned)) {
    return cleaned;
  }

  const aliasedWhole = LANGUAGE_ALIASES[cleaned];
  if (aliasedWhole && supportedCodes.includes(aliasedWhole)) {
    return aliasedWhole;
  }

  const primarySubtag = cleaned.split(/[-_]/)[0] || '';
  if (primarySubtag) {
    if (supportedCodes.includes(primarySubtag)) {
      return primarySubtag;
    }
    const aliasedPrimary = LANGUAGE_ALIASES[primarySubtag];
    if (aliasedPrimary && supportedCodes.includes(aliasedPrimary)) {
      return aliasedPrimary;
    }
  }

  return null;
}

export function getBrowserPreferredLanguageList(): string[] {
  const candidates: string[] = [];
  const pushUnique = (val?: unknown) => {
    if (typeof val !== 'string') return;
    const trimmed = val.trim();
    if (!trimmed) return;
    if (!candidates.includes(trimmed)) {
      candidates.push(trimmed);
    }
  };

  if (typeof navigator !== 'undefined') {
    if (Array.isArray(navigator.languages)) {
      for (const item of navigator.languages) {
        pushUnique(item);
      }
    }
    pushUnique(navigator.language);
    pushUnique((navigator as any).userLanguage);
    pushUnique((navigator as any).browserLanguage);
  }

  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
      const resolved = Intl.DateTimeFormat().resolvedOptions()?.locale;
      pushUnique(resolved);
    }
  } catch {
    // ignore Intl locale resolution issues
  }

  return candidates;
}

export function detectDeviceLanguage(
  candidatesOverride?: readonly string[],
  supportedCodes: readonly string[] = DEFAULT_SUPPORTED_LANGUAGE_CODES,
): DeviceLanguageDetectionResult {
  const candidates =
    candidatesOverride !== undefined
      ? Array.from(candidatesOverride)
      : getBrowserPreferredLanguageList();

  for (const tag of candidates) {
    const normalized = normalizeLanguageTag(tag, supportedCodes);
    if (normalized) {
      return { lang: normalized, matchedTag: tag, isFallback: false };
    }
  }

  if (candidates.length > 0) {
    const englishFallback = supportedCodes.includes('en') ? 'en' : supportedCodes[0] || 'uk';
    return { lang: englishFallback, matchedTag: null, isFallback: true };
  }

  return { lang: supportedCodes[0] || 'uk', matchedTag: null, isFallback: true };
}

export function getStoredLanguageMode(): LanguagePreferenceMode {
  if (typeof localStorage === 'undefined') return 'auto';
  try {
    return localStorage.getItem(LANG_MODE_STORAGE_KEY) === 'manual' ? 'manual' : 'auto';
  } catch {
    return 'auto';
  }
}

export function resolveInitialLanguage(
  supportedCodes: readonly string[] = DEFAULT_SUPPORTED_LANGUAGE_CODES,
): InitialLanguageResolution {
  const detected = detectDeviceLanguage(undefined, supportedCodes);
  const mode = getStoredLanguageMode();

  if (mode === 'manual' && typeof localStorage !== 'undefined') {
    try {
      const saved =
        localStorage.getItem(LANG_STORAGE_KEY) ||
        localStorage.getItem(LANG_LEGACY_STORAGE_KEY);
      const normalized = normalizeLanguageTag(saved, supportedCodes);
      if (normalized) {
        return { lang: normalized, mode: 'manual', detected };
      }
    } catch {
      // ignore storage errors
    }
  }

  return { lang: detected.lang, mode: 'auto', detected };
}

export function syncDocumentLanguage(lang: string): void {
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = lang;
  }
}

export function saveLanguagePreference(
  selection: string,
  supportedCodes: readonly string[] = DEFAULT_SUPPORTED_LANGUAGE_CODES,
): InitialLanguageResolution {
  const detected = detectDeviceLanguage(undefined, supportedCodes);
  const isAuto = selection === 'auto';
  const resolvedLang = isAuto
    ? detected.lang
    : normalizeLanguageTag(selection, supportedCodes) || detected.lang;
  const mode: LanguagePreferenceMode = isAuto ? 'auto' : 'manual';

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LANG_MODE_STORAGE_KEY, mode);
      localStorage.setItem(LANG_STORAGE_KEY, resolvedLang);
      localStorage.setItem(LANG_LEGACY_STORAGE_KEY, resolvedLang);
    } catch {
      // ignore storage errors
    }
  }

  syncDocumentLanguage(resolvedLang);
  return { lang: resolvedLang, mode, detected };
}

export function readEffectiveStoredLanguage(
  supportedCodes: readonly string[] = DEFAULT_SUPPORTED_LANGUAGE_CODES,
): string {
  return resolveInitialLanguage(supportedCodes).lang;
}
