import type { LocaleMeta } from './types';
import type { translations as UkTranslations } from './uk';

export type TranslationKey = keyof typeof UkTranslations;
export type Language = string;
type TranslationDict = Record<string, string>;

export const AVAILABLE_LANGUAGES: LocaleMeta[] = [
  { code: 'uk', label: 'UK', nativeName: 'Українська', flag: '🇺🇦' },
  { code: 'en', label: 'EN', nativeName: 'English', flag: '🇬🇧' },
  { code: 'es', label: 'ES', nativeName: 'Español', flag: '🇪🇸' },
  { code: 'ko', label: 'KO', nativeName: '한국어', flag: '🇰🇷' },
];

// Sort languages: Ukrainian (uk) first, then alphabetical by label
AVAILABLE_LANGUAGES.sort((a, b) => {
  if (a.code === 'uk') return -1;
  if (b.code === 'uk') return 1;
  return a.label.localeCompare(b.label);
});

const localeLoaders: Record<string, () => Promise<{ translations: TranslationDict }>> = {
  uk: () => import('./uk'),
  en: () => import('./en'),
  es: () => import('./es'),
  ko: () => import('./ko'),
};

export const translations: Record<string, TranslationDict> = {};

const inflightLoads = new Map<string, Promise<TranslationDict>>();
const localeListeners = new Set<() => void>();
let localeRevision = 0;

function notifyLocaleListeners(): void {
  localeRevision += 1;
  localeListeners.forEach((listener) => listener());
}

export function subscribeLocaleLoaded(listener: () => void): () => void {
  localeListeners.add(listener);
  return () => {
    localeListeners.delete(listener);
  };
}

export function getLocaleRevision(): number {
  return localeRevision;
}

export function isLocaleLoaded(lang: string): boolean {
  return Boolean(translations[lang]);
}

export function loadLocale(lang: string): Promise<TranslationDict> {
  const target = localeLoaders[lang] ? lang : 'uk';
  if (translations[target]) {
    return Promise.resolve(translations[target]);
  }
  const existing = inflightLoads.get(target);
  if (existing) return existing;

  const loaderPromise = localeLoaders[target]()
    .then((mod) => {
      translations[target] = mod.translations as TranslationDict;
      inflightLoads.delete(target);
      notifyLocaleListeners();
      return translations[target];
    })
    .catch((err) => {
      inflightLoads.delete(target);
      throw err;
    });

  inflightLoads.set(target, loaderPromise);
  return loaderPromise;
}

export function getTranslation(lang: string, key: TranslationKey): string {
  const dict = translations[lang] || translations['uk'];
  if (dict && dict[key]) return dict[key];
  const fallback = translations['uk'];
  if (fallback && fallback[key]) return fallback[key];
  const firstLoaded = Object.values(translations)[0];
  return firstLoaded?.[key] || key;
}

export * from './types';
export * from './languageDetection';
