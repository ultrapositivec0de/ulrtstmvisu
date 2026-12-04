import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';

// Minimal Node localStorage polyfill before importing browser stores
const storageMap = new Map<string, string>();
(globalThis as any).localStorage = {
  get length() {
    return storageMap.size;
  },
  key(index: number) {
    return Array.from(storageMap.keys())[index] ?? null;
  },
  getItem(k: string) {
    return storageMap.has(k) ? storageMap.get(k)! : null;
  },
  setItem(k: string, v: string) {
    storageMap.set(k, String(v));
  },
  removeItem(k: string) {
    storageMap.delete(k);
  },
  clear() {
    storageMap.clear();
  },
};

async function runTests() {
  const {
    compareSemverVersions,
    normalizeRepoSlug,
    getCurrentAppVersion,
  } = await import('../src/services/updateCheckService');
  const { useOnboardingStore } = await import('../src/store/onboardingStore');
  const {
    collectBatchBackupBundle,
    formatCachedLinksAsMarkdown,
    formatCachedLinksAsTxt,
    parseBatchBackupPayload,
    applyBatchBackupImport,
  } = await import('../src/services/backup/batchSettingsBackupService');
  const { upsertCachedImage, getAllCachedImages } = await import('../src/services/imageCacheDb');

  // --- Stage 8 Checks ---
  const { readFileSync } = await import('node:fs');
  const pkgVersion = JSON.parse(readFileSync('package.json', 'utf8')).version;
  assert.equal(getCurrentAppVersion(), pkgVersion);
  assert.equal(compareSemverVersions('4.8.18', '4.8.17'), 1);
  assert.equal(compareSemverVersions('v4.8.17', '4.8.17'), 0);
  assert.equal(compareSemverVersions('4.8.16', '4.8.17'), -1);
  assert.equal(compareSemverVersions('4.9.0-beta.1', '4.9.0'), -1);
  assert.equal(
    normalizeRepoSlug('https://github.com/ultrapositivec0de/ulrtstmvisu.git'),
    'ultrapositivec0de/ulrtstmvisu'
  );

  // --- Stage 9 Checks ---
  useOnboardingStore.setState({
    hasCompletedTour: false,
    hasSkippedTour: false,
    isTourActive: false,
    currentStepIndex: 0,
    showSteemSyntaxHints: true,
  });
  assert.equal(useOnboardingStore.getState().maybeAutoStartTour(), true);
  assert.equal(useOnboardingStore.getState().isTourActive, true);
  useOnboardingStore.getState().nextStep(6);
  assert.equal(useOnboardingStore.getState().currentStepIndex, 1);
  useOnboardingStore.getState().prevStep();
  assert.equal(useOnboardingStore.getState().currentStepIndex, 0);
  useOnboardingStore.getState().skipTour();
  assert.equal(useOnboardingStore.getState().isTourActive, false);
  assert.equal(useOnboardingStore.getState().hasSkippedTour, true);
  assert.equal(useOnboardingStore.getState().maybeAutoStartTour(), false);
  useOnboardingStore.getState().setShowSteemSyntaxHints(false);
  assert.equal(useOnboardingStore.getState().showSteemSyntaxHints, false);

  // --- Stage 10 Checks ---
  localStorage.setItem('steem_theme_id', 'nordic-dusk');
  localStorage.setItem('steem_editor_font_size', '18');
  localStorage.setItem('steem_reader_config_v1', JSON.stringify({ daysLimit: 30, whiteList: ['alice'] }));
  localStorage.setItem('steem_muted_users', JSON.stringify(['spammer']));
  localStorage.setItem('steem_vault_secret_should_never_export', 'SECRET_KEY_VALUE');

  await upsertCachedImage({
    url: 'https://cdn.steemitimages.com/DQmTestHash123456789012345678901234567890123456/photo.jpg',
    originalName: 'sunset-carpathians.jpg',
    source: 'uploaded',
    silent: true,
  });

  const bundle = await collectBatchBackupBundle([
    'appearance',
    'editorAndAudio',
    'readerFiltersAndLists',
    'cachedGalleryLinks',
  ]);
  assert.equal(bundle.settings.appearance?.steem_theme_id, 'nordic-dusk');
  assert.equal(bundle.settings.readerFiltersAndLists?.steem_muted_users, JSON.stringify(['spammer']));
  assert.equal(bundle.cachedGalleryLinks.length, 1);
  assert.equal(bundle.cachedGalleryLinks[0].originalName, 'sunset-carpathians.jpg');
  // Security assertion: private vault keys must never appear in exported bundle
  assert.equal(JSON.stringify(bundle).includes('SECRET_KEY_VALUE'), false);

  // Test ZIP roundtrip + malicious key filtering
  const tamperedBundle = {
    ...bundle,
    settings: {
      ...bundle.settings,
      appearance: {
        ...bundle.settings.appearance,
        steem_vault_master_key: 'INJECTED_EVIL_KEY',
      },
    },
  };
  const zipBytes = zipSync({
    'settings-bundle.json': strToU8(JSON.stringify(tamperedBundle)),
  });
  const parsedZip = parseBatchBackupPayload('backup.zip', zipBytes);
  assert.equal(parsedZip.sourceFormat, 'zip');
  assert.equal(parsedZip.totalGalleryLinks, 1);
  assert.equal(parsedZip.bundle.settings.appearance?.steem_vault_master_key, undefined);

  // Test MD & TXT link extraction
  const mdText = formatCachedLinksAsMarkdown(bundle.cachedGalleryLinks);
  const parsedMd = parseBatchBackupPayload('gallery.md', mdText);
  assert.equal(parsedMd.sourceFormat, 'md');
  assert.equal(parsedMd.totalGalleryLinks, 1);
  assert.equal(parsedMd.bundle.cachedGalleryLinks[0].originalName, 'sunset-carpathians.jpg');

  const txtText = formatCachedLinksAsTxt(bundle.cachedGalleryLinks);
  const parsedTxt = parseBatchBackupPayload('gallery.txt', txtText);
  assert.equal(parsedTxt.sourceFormat, 'txt');
  assert.equal(parsedTxt.totalGalleryLinks, 1);

  // Clear localStorage and restore from parsed ZIP
  localStorage.removeItem('steem_theme_id');
  const importRes = await applyBatchBackupImport(parsedZip.bundle, [
    'appearance',
    'readerFiltersAndLists',
    'cachedGalleryLinks',
  ]);
  assert.ok(importRes.importedSettingsKeys >= 3);
  assert.equal(importRes.importedGalleryLinks, 1);
  assert.equal(localStorage.getItem('steem_theme_id'), 'nordic-dusk');
  assert.equal(localStorage.getItem('steem_vault_master_key'), null);
  const allAfter = await getAllCachedImages();
  assert.equal(allAfter.length, 1);

  console.log('Stage 8, 9, and 10 verification tests PASSED cleanly.');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
