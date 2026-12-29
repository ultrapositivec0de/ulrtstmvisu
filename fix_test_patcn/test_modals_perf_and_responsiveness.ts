import fs from 'node:fs';
import path from 'node:path';

let passed = 0;
let failed = 0;

function read(relPath: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
}

function assert(condition: boolean, name: string, detail?: string): void {
  if (condition) {
    passed += 1;
    console.log(`PASS: ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

// 1. AppModals.tsx & AppModalsHost.tsx & modalLoaders.ts & HeaderRightActions.tsx
const appModals = read('src/components/modals/AppModals.tsx');
const appModalsHost = read('src/components/modals/AppModalsHost.tsx');
const modalLoaders = read('src/components/modals/modalLoaders.ts');
const modalBoundary = read('src/components/modals/ModalSuspenseBoundary.tsx');
const headerRight = read('src/components/header/HeaderRightActions.tsx');

assert(
  !/<React\.Suspense\s+fallback=\{null\}\s*>\s*<AnimatePresence>/m.test(appModals),
  'AppModals has no global Suspense fallback={null} wrapping AnimatePresence'
);
assert(
  !appModals.includes('fallback={null}') && !appModalsHost.includes('fallback={null}'),
  'AppModals and AppModalsHost have no empty fallback={null} Suspense wrappers'
);
assert(
  appModals.includes('ModalSuspenseBoundary') && appModalsHost.includes('ModalSuspenseBoundary'),
  'AppModals and AppModalsHost use ModalSuspenseBoundary'
);
assert(
  modalBoundary.includes('--modal-bg') &&
    modalBoundary.includes('--modal-border') &&
    modalBoundary.includes('--modal-shadow') &&
    modalBoundary.includes('--accent'),
  'ModalSuspenseBoundary uses global CSS design tokens'
);
assert(
  ['loadSettingsModal', 'loadKeysModal', 'loadQuickStyleMenu', 'loadPublishModal', 'loadHiddenWalletModal'].every(
    (fn) => modalLoaders.includes(`export const ${fn}`)
  ),
  'modalLoaders exports cached loaders for all 5 frequent modals'
);
assert(
  modalLoaders.includes('requestIdleCallback') && appModals.includes('scheduleFrequentModalPreload'),
  'Frequent modals are preloaded via requestIdleCallback on AppModals mount'
);
assert(
  headerRight.includes('onPointerEnter') &&
    headerRight.includes('onFocus') &&
    headerRight.includes('loadKeysModal') &&
    headerRight.includes('loadSettingsModal') &&
    headerRight.includes('loadPublishModal'),
  'HeaderRightActions preloads frequent modals on pointer enter / focus'
);
assert(
  appModals.includes('React.memo((props)') && appModals.includes('areAppModalsPropsEqual'),
  'AppModals is wrapped in React.memo with idle comparator'
);
assert(
  !appModals.includes('backdrop-blur-md') && !appModalsHost.includes('backdrop-blur-md'),
  'AppModals and AppModalsHost use backdrop-blur-dynamic instead of hardcoded backdrop-blur-md'
);
assert(
  appModals.includes('backdrop-blur-dynamic') && appModalsHost.includes('backdrop-blur-dynamic'),
  'PWA banner and status toast apply backdrop-blur-dynamic'
);

// 2. SettingsModal.tsx, SettingsCacheSection.tsx & cacheManagerService.ts
const settingsModal = read('src/components/modals/SettingsModal.tsx');
const settingsCacheSection = read('src/components/modals/settings/SettingsCacheSection.tsx');
const cacheManager = read('src/services/cacheManagerService.ts');

assert(
  !/if\s*\(\s*isOpen\s*&&\s*settingsTab\s*===\s*'general'\s*\)/.test(settingsModal),
  'SettingsModal does not auto-run getCacheBreakdown on open / tab switch'
);
assert(
  settingsModal.includes('scanIdRef') && settingsModal.includes('isMountedRef') && settingsModal.includes('lastCachedBreakdown'),
  'SettingsModal guards async cache scan against races/unmounts and caches last result'
);
assert(
  cacheManager.includes('estimateItemsByteLengthYielding') &&
    !cacheManager.includes('JSON.stringify(buckets)') &&
    !cacheManager.includes('JSON.stringify(profileEntries)'),
  'cacheManagerService avoids monolithic JSON.stringify(buckets/profileEntries) and yields between chunks'
);
assert(
  settingsCacheSection.includes("isScanningCache ? '...' : '—'") &&
    settingsCacheSection.includes("t('cacheNotScannedHint')"),
  'SettingsCacheSection shows idle placeholder and localized deferred-scan hint'
);

// 3. BaseModal.tsx & AppWorkspaceHost.tsx
const baseModal = read('src/components/modals/BaseModal.tsx');
const workspaceHost = read('src/components/screens/AppWorkspaceHost.tsx');

assert(
  baseModal.includes('--modal-bg') &&
    baseModal.includes('--modal-border') &&
    baseModal.includes('--modal-shadow'),
  'BaseModal preserves global CSS design tokens'
);
assert(
  baseModal.includes("pointerEvents: 'none'") && baseModal.includes('window.requestAnimationFrame'),
  'BaseModal disables backdrop pointer events on exit and defers editable blur via rAF'
);
assert(
  baseModal.includes('window.scrollY !== 0 || window.scrollX !== 0'),
  'BaseModal guards window.scrollTo(0, 0) behind non-zero scroll check'
);
assert(
  workspaceHost.includes('MotionConfig reducedMotion='),
  'AppWorkspaceHost preserves MotionConfig reducedMotion'
);

// 4. Locale parity (uk, en, es, ko)
function extractLocaleKeys(filePath: string): Set<string> {
  const src = read(filePath);
  const start = src.indexOf('export const translations = {');
  const end = src.lastIndexOf('} as const;');
  const body = start >= 0 && end > start ? src.slice(start, end) : src;
  const keys = new Set<string>();
  const re = /^\s*"([^"]+)":/gm;
  let match: RegExpExecArray | null;
  while ((match = re.exec(body)) !== null) {
    keys.add(match[1]);
  }
  return keys;
}

const ukKeys = extractLocaleKeys('src/locales/uk.ts');
const enKeys = extractLocaleKeys('src/locales/en.ts');
const esKeys = extractLocaleKeys('src/locales/es.ts');
const koKeys = extractLocaleKeys('src/locales/ko.ts');

const newKeys = ['loadingModal', 'cacheNotScannedHint'];
assert(
  newKeys.every((k) => ukKeys.has(k) && enKeys.has(k) && esKeys.has(k) && koKeys.has(k)),
  'New modal performance keys exist in uk, en, es, and ko locales'
);

const missingFromAny = [...ukKeys].filter(
  (k) => !enKeys.has(k) || !esKeys.has(k) || !koKeys.has(k)
);
const extraInOthers = [
  ...[...enKeys].filter((k) => !ukKeys.has(k)),
  ...[...esKeys].filter((k) => !ukKeys.has(k)),
  ...[...koKeys].filter((k) => !ukKeys.has(k)),
];
assert(
  missingFromAny.length === 0 && extraInOthers.length === 0,
  `100% locale key parity across uk/en/es/ko (${ukKeys.size} keys)`,
  `missing=${missingFromAny.slice(0, 5).join(',')} extra=${extraInOthers.slice(0, 5).join(',')}`
);

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
