import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeLanguageTag,
  detectDeviceLanguage,
  resolveInitialLanguage,
  saveLanguagePreference,
  LANG_STORAGE_KEY,
  LANG_LEGACY_STORAGE_KEY,
  LANG_MODE_STORAGE_KEY,
} from '../src/locales/languageDetection';
import { translations as uk } from '../src/locales/uk';
import { translations as en } from '../src/locales/en';
import { translations as es } from '../src/locales/es';
import { translations as ko } from '../src/locales/ko';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, val: string) => {
      store.set(key, String(val));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  return store;
}

function mockNavigatorLanguages(languages: string[], language?: string) {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      languages,
      language: language ?? languages[0] ?? '',
    },
  });
}

const REQUIRED_LANGUAGE_KEYS = [
  'language',
  'languageAutoOption',
  'languageAutoDesc',
  'languageDetectedLabel',
  'languageManualLabel',
] as const;

async function main() {
  const storageMap = installMemoryLocalStorage();

  // 1. BCP-47 tag & alias normalization
  assert.equal(normalizeLanguageTag('uk-UA'), 'uk');
  assert.equal(normalizeLanguageTag('en_GB'), 'en');
  assert.equal(normalizeLanguageTag('es-419'), 'es');
  assert.equal(normalizeLanguageTag('ko-KR'), 'ko');
  assert.equal(normalizeLanguageTag('ua'), 'uk');
  assert.equal(normalizeLanguageTag('KR'), 'ko');
  assert.equal(normalizeLanguageTag('fr-FR'), null);
  assert.equal(normalizeLanguageTag(''), null);

  // 2. Device/browser language priority resolution
  assert.deepEqual(detectDeviceLanguage(['fr-FR', 'es-MX', 'en-US']), {
    lang: 'es',
    matchedTag: 'es-MX',
    isFallback: false,
  });
  assert.deepEqual(detectDeviceLanguage(['de-DE', 'uk-UA']), {
    lang: 'uk',
    matchedTag: 'uk-UA',
    isFallback: false,
  });
  assert.deepEqual(detectDeviceLanguage(['ja-JP']), {
    lang: 'en',
    matchedTag: null,
    isFallback: true,
  });
  assert.deepEqual(detectDeviceLanguage([]), {
    lang: 'uk',
    matchedTag: null,
    isFallback: true,
  });

  // 3. Auto vs Manual persistence lifecycle
  mockNavigatorLanguages(['es-ES', 'en-US']);
  // Legacy cached steem_lang without manual mode flag adapts automatically
  storageMap.set(LANG_STORAGE_KEY, 'uk');
  let resolved = resolveInitialLanguage();
  assert.equal(resolved.mode, 'auto');
  assert.equal(resolved.lang, 'es');

  // Switch manually to Korean
  resolved = saveLanguagePreference('ko');
  assert.equal(resolved.mode, 'manual');
  assert.equal(resolved.lang, 'ko');
  assert.equal(storageMap.get(LANG_MODE_STORAGE_KEY), 'manual');
  assert.equal(storageMap.get(LANG_STORAGE_KEY), 'ko');
  assert.equal(storageMap.get(LANG_LEGACY_STORAGE_KEY), 'ko');

  // Even when browser switches to Ukrainian, manual mode preserves 'ko'
  mockNavigatorLanguages(['uk-UA', 'en-US']);
  resolved = resolveInitialLanguage();
  assert.equal(resolved.mode, 'manual');
  assert.equal(resolved.lang, 'ko');

  // Switching back to 'auto' immediately picks up browser language ('uk')
  resolved = saveLanguagePreference('auto');
  assert.equal(resolved.mode, 'auto');
  assert.equal(resolved.lang, 'uk');
  assert.equal(storageMap.get(LANG_MODE_STORAGE_KEY), 'auto');
  assert.equal(storageMap.get(LANG_STORAGE_KEY), 'uk');

  // 4. UI & localization audit
  const root = process.cwd();
  const headerRightSrc = fs.readFileSync(
    path.join(root, 'src/components/header/HeaderRightActions.tsx'),
    'utf8',
  );
  const settingsModalSrc = fs.readFileSync(
    path.join(root, 'src/components/modals/SettingsModal.tsx'),
    'utf8',
  );
  const settingsAppearanceSrc = fs.readFileSync(
    path.join(root, 'src/components/modals/settings/SettingsAppearanceSection.tsx'),
    'utf8',
  );

  assert.ok(
    /hidden sm:block[^>]*lang-menu-container/.test(headerRightSrc),
    'Header language switcher should hide on very narrow screens (<640px) and show on sm+',
  );
  assert.match(headerRightSrc, /id="header-language-toggle-btn"/);
  assert.ok(
    !/id="header-language-toggle-btn"[\s\S]*?bg-emerald-400[\s\S]*?<\/button>/.test(headerRightSrc),
    'Header language toggle button must not render a green status dot beside the language code',
  );
  assert.match(headerRightSrc, /setLang\('auto'\)/);
  assert.match(settingsModalSrc, /<SettingsAppearanceSection[\s\S]*lang=\{lang\}[\s\S]*setLang=\{setLang\}/);
  assert.match(settingsAppearanceSrc, /setLang\('auto'\)/);
  assert.match(settingsAppearanceSrc, /AVAILABLE_LANGUAGES\.map/);

  for (const key of REQUIRED_LANGUAGE_KEYS) {
    for (const [localeName, dict] of [
      ['uk', uk],
      ['en', en],
      ['es', es],
      ['ko', ko],
    ] as const) {
      const value = (dict as Record<string, string>)[key];
      assert.ok(
        typeof value === 'string' && value.trim().length > 0,
        `Missing locale key "${key}" in ${localeName}.ts`,
      );
    }
  }

  console.log('Language auto-detection and header/settings selector tests passed!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
