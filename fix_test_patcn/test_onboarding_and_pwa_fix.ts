import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Mock minimal localStorage before importing Zustand store
const storageMap = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (storageMap.has(k) ? storageMap.get(k)! : null),
  setItem: (k: string, v: string) => storageMap.set(k, String(v)),
  removeItem: (k: string) => storageMap.delete(k),
  clear: () => storageMap.clear(),
};

async function runTests() {
  const { useOnboardingStore } = await import('../src/store/onboardingStore');
  const { getTranslation } = await import('../src/locales');

  // 1. Default clean launch: strictly opt-in (no auto-start tour, live guide off by default)
  const initialState = useOnboardingStore.getState();
  assert.equal(initialState.isInteractiveGuideEnabled, false, 'Live guide must default to false (opt-in)');
  assert.equal(initialState.isTourActive, false, 'Tour must NOT auto-start on boot');
  assert.equal(initialState.guideInteractionMode, 'inspect', 'Default guide mode should be inspect');

  // 2. Calling maybeAutoStartTour must remain a safe no-op
  const autoStarted = initialState.maybeAutoStartTour();
  assert.equal(autoStarted, false, 'maybeAutoStartTour must return false');
  assert.equal(useOnboardingStore.getState().isTourActive, false, 'Tour must remain inactive after maybeAutoStartTour');

  // 3. Opt-in toggling & persistence
  useOnboardingStore.getState().setInteractiveGuideEnabled(true);
  assert.equal(useOnboardingStore.getState().isInteractiveGuideEnabled, true);
  const persistedRaw = storageMap.get('steem_onboarding_state_v1');
  assert.ok(persistedRaw, 'Onboarding state should be persisted in localStorage');
  const persisted = JSON.parse(persistedRaw!);
  assert.equal(persisted.isInteractiveGuideEnabled, true);

  // Toggle mode
  useOnboardingStore.getState().setGuideInteractionMode('hybrid');
  assert.equal(useOnboardingStore.getState().guideInteractionMode, 'hybrid');

  // Turn off again
  useOnboardingStore.getState().toggleInteractiveGuide();
  assert.equal(useOnboardingStore.getState().isInteractiveGuideEnabled, false);

  // 4. Verify locale synchronization across uk, en, es, ko for new keys
  const requiredKeys = [
    'welcomeOnboardingTitle',
    'welcomeOnboardingDesc',
    'onboardingLiveGuideTitle',
    'onboardingLiveGuideDesc',
    'guideModeInspect',
    'guideModeHybrid',
    'guideInitialTitle',
    'guideInitialDesc',
    'guideExecuteBtn',
    'guideTurnOffBtn',
    'guideItemPublishTitle',
    'guideItemHiddenWalletTitle',
  ] as const;

  for (const lang of ['uk', 'en', 'es', 'ko'] as const) {
    for (const key of requiredKeys) {
      const val = getTranslation(lang, key as any);
      assert.ok(val && val.trim().length > 0 && val !== key, `Missing or untranslated key "${key}" for "${lang}"`);
    }
  }

  // 5. Verify OnboardingTourOverlay no longer contains auto-start timer or heavy backdrop blur
  const tourOverlaySrc = fs.readFileSync(
    path.resolve('src/components/onboarding/OnboardingTourOverlay.tsx'),
    'utf8'
  );
  assert.equal(
    tourOverlaySrc.includes('maybeAutoStartTour'),
    false,
    'OnboardingTourOverlay must not invoke maybeAutoStartTour'
  );
  assert.equal(
    tourOverlaySrc.includes('bg-black/60'),
    false,
    'OnboardingTourOverlay must not darken the entire startup screen with bg-black/60'
  );

  // 6. Verify AppModals positions PWA banner safely above mobile bottom bars & suppresses on startup
  const appModalsSrc = fs.readFileSync(path.resolve('src/components/modals/AppModals.tsx'), 'utf8');
  assert.ok(appModalsSrc.includes('suppressFloatingBanners'), 'AppModals must accept suppressFloatingBanners');
  assert.ok(appModalsSrc.includes('isPwaDwellReady'), 'AppModals must gate PWA banner behind dwell timer');
  assert.ok(appModalsSrc.includes('z-[165]'), 'PWA banner z-index must stay safely above widget yet below modals');

  // 7. Verify Steem Markdown Hints bar was cleanly removed from editor and defaults to false
  assert.equal(initialState.showSteemSyntaxHints, false, 'showSteemSyntaxHints must default to false');
  assert.equal(
    fs.existsSync(path.resolve('src/components/editor/SteemSyntaxHints.tsx')),
    false,
    'SteemSyntaxHints.tsx must be deleted'
  );
  const editorPaneSrc = fs.readFileSync(path.resolve('src/components/editor/EditorPane.tsx'), 'utf8');
  assert.equal(
    editorPaneSrc.includes('SteemSyntaxHints'),
    false,
    'EditorPane.tsx must not render or import SteemSyntaxHints'
  );

  // 8. Verify PWA manifest, Service Worker, icons, and early beforeinstallprompt capture
  const manifest = JSON.parse(fs.readFileSync(path.resolve('public/manifest.json'), 'utf8'));
  assert.ok(manifest.id, 'manifest.json must declare id');
  assert.ok(manifest.start_url, 'manifest.json must declare start_url');
  assert.ok(manifest.scope, 'manifest.json must declare scope');
  assert.equal(manifest.display, 'standalone', 'manifest.json display must be standalone');
  assert.ok(manifest.short_name && manifest.short_name.length <= 12, 'manifest.short_name should be <= 12 chars');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 4, 'manifest.json must include icon entries');
  for (const icon of manifest.icons) {
    assert.ok(fs.existsSync(path.resolve('public', icon.src)), `Manifest icon missing in public/: ${icon.src}`);
  }
  assert.ok(fs.existsSync(path.resolve('public/sw.js')), 'public/sw.js must exist');
  assert.ok(fs.existsSync(path.resolve('public/apple-touch-icon.png')), 'public/apple-touch-icon.png must exist');

  const mainSrc = fs.readFileSync(path.resolve('src/main.tsx'), 'utf8');
  assert.ok(mainSrc.includes('__steemDeferredInstallPrompt'), 'main.tsx must capture early beforeinstallprompt');

  const pwaHookSrc = fs.readFileSync(path.resolve('src/hooks/usePwaAndNotifications.ts'), 'utf8');
  assert.ok(pwaHookSrc.includes('__steemDeferredInstallPrompt'), 'usePwaAndNotifications must consume early beforeinstallprompt');
  assert.ok(pwaHookSrc.includes('window-controls-overlay'), 'usePwaAndNotifications must observe standalone & WCO modes');

  const headerRightSrc = fs.readFileSync(path.resolve('src/components/header/HeaderRightActions.tsx'), 'utf8');
  assert.ok(headerRightSrc.includes('handleInstallPwa'), 'HeaderRightActions must expose PWA install on desktop & compact header');

  const newPwaKeys = ['pwaReadyNativeBadge', 'pwaIframeNotice', 'pwaOpenStandaloneTabBtn'] as const;
  for (const lang of ['uk', 'en', 'es', 'ko'] as const) {
    for (const key of newPwaKeys) {
      const val = getTranslation(lang, key as any);
      assert.ok(val && val.trim().length > 0 && val !== key, `Missing or untranslated PWA key "${key}" for "${lang}"`);
    }
  }

  console.log('ALL_ONBOARDING_AND_PWA_TESTS_PASSED');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
