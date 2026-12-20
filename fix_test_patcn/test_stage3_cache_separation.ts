import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).localStorage = dom.window.localStorage;
(globalThis as any).CustomEvent = dom.window.CustomEvent;
(globalThis as any).Blob = dom.window.Blob;

import {
  DEFAULT_CACHE_CLEAR_SELECTION,
  TEMP_SERVICE_STORAGE_KEYS,
  buildNeutralinoAllowedPathSizes,
  clearSelectedCacheCategories,
  computeSafeImageHttpCacheTargets,
  getCacheBreakdown,
  type LinuxCacheDirEntry,
} from '../src/services/cacheManagerService';
import { upsertCachedImage, getAllCachedImages, clearImageCache } from '../src/services/imageCacheDb';

async function run() {
  let passed = 0;
  const check = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  };

  // 1. Safe defaults
  await check('DEFAULT_CACHE_CLEAR_SELECTION protects gallery, pinned, and native by default', () => {
    assert.equal(DEFAULT_CACHE_CLEAR_SELECTION.galleryReservedImages, false);
    assert.equal(DEFAULT_CACHE_CLEAR_SELECTION.alsoRemoveGalleryLinks, false);
    assert.equal(DEFAULT_CACHE_CLEAR_SELECTION.nativeAndLinux, false);
    assert.equal(DEFAULT_CACHE_CLEAR_SELECTION.pinnedPosts, false);
    assert.equal(DEFAULT_CACHE_CLEAR_SELECTION.imageBlobs, false);
    assert.equal(DEFAULT_CACHE_CLEAR_SELECTION.tempServiceData, true);
  });

  // Seed 3 distinct image sources in memory fallback (indexedDB undefined in Node)
  await clearImageCache({ removeLinksToo: true });
  await upsertCachedImage({
    url: 'https://cdn.steemitimages.com/DQmPost1/post.jpg',
    blob: new Blob(['post-bytes-1234'], { type: 'image/jpeg' }),
    source: 'post_cache',
    keepLink: false,
    silent: true,
  });
  await upsertCachedImage({
    url: 'https://images.pexels.com/photos/1/stock.jpg',
    blob: new Blob(['stock-bytes-56'], { type: 'image/jpeg' }),
    source: 'stock',
    keepLink: false,
    silent: true,
  });
  await upsertCachedImage({
    url: 'https://cdn.steemitimages.com/DQmUpload1/mine.png',
    blob: new Blob(['uploaded-reserved-bytes-7890'], { type: 'image/png' }),
    source: 'uploaded',
    keepLink: true,
    silent: true,
  });

  localStorage.setItem('steem_uploaded_images_v2', JSON.stringify([{ url: 'https://cdn.steemitimages.com/DQmUpload1/mine.png' }]));
  localStorage.setItem('steem_editor_source_links', JSON.stringify({ a: 'b' }));
  localStorage.setItem('steem_user_theme', 'dark');
  for (const key of TEMP_SERVICE_STORAGE_KEYS) {
    localStorage.setItem(key, 'temp-value');
  }

  // 2. Breakdown separates post_cache, stock, uploaded, and tempServiceData
  await check('getCacheBreakdown separates post_cache, stock, uploaded, and tempServiceData', async () => {
    const bd = await getCacheBreakdown();
    assert.equal(bd.imageBlobs.blobCount, 1);
    assert.equal(bd.galleryReservedImages.blobCount, 1);
    assert.equal(bd.galleryReservedImages.uploadedLinksCount, 1);
    assert.equal(bd.stockAndSw.stockBlobCount, 1);
    assert.equal(bd.tempServiceData.count, TEMP_SERVICE_STORAGE_KEYS.length);
  });

  // 3. Clearing post_cache + stockAndSw + tempServiceData NEVER touches uploaded gallery or user settings
  await check('Clearing imageBlobs + stockAndSw + tempServiceData preserves uploaded gallery and user settings', async () => {
    const res = await clearSelectedCacheCategories({
      feedCache: false,
      profileCache: false,
      curationAndInbox: false,
      tempServiceData: true,
      pinnedPosts: false,
      imageBlobs: true,
      stockAndSw: true,
      galleryReservedImages: false,
      alsoRemoveGalleryLinks: false,
      nativeAndLinux: false,
    });
    assert.equal(res.partialBlobCleanup, true, 'expected partialBlobCleanup=true when uploaded blob remains');

    const remaining = await getAllCachedImages();
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].source, 'uploaded');
    assert.ok(remaining[0].blob && remaining[0].blob.size > 0, 'uploaded blob must remain intact');

    assert.ok(localStorage.getItem('steem_uploaded_images_v2'), 'gallery links must remain intact');
    assert.ok(localStorage.getItem('steem_editor_source_links'), 'source links must remain intact');
    assert.equal(localStorage.getItem('steem_user_theme'), 'dark');
    for (const key of TEMP_SERVICE_STORAGE_KEYS) {
      assert.equal(localStorage.getItem(key), null, `expected ${key} cleared`);
    }
  });

  // 4. Clearing galleryReservedImages without alsoRemoveGalleryLinks strips blob only
  await check('Clearing galleryReservedImages (links kept) drops blob but preserves gallery link metadata', async () => {
    const res = await clearSelectedCacheCategories({
      feedCache: false,
      profileCache: false,
      curationAndInbox: false,
      tempServiceData: false,
      pinnedPosts: false,
      imageBlobs: false,
      stockAndSw: false,
      galleryReservedImages: true,
      alsoRemoveGalleryLinks: false,
      nativeAndLinux: false,
    });
    assert.equal(res.partialBlobCleanup, false);
    const remaining = await getAllCachedImages();
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].blob, null);
    assert.ok(localStorage.getItem('steem_uploaded_images_v2'));
  });

  // 5. Clearing galleryReservedImages with alsoRemoveGalleryLinks deletes metadata + localStorage keys
  await check('Clearing galleryReservedImages with alsoRemoveGalleryLinks removes everything in gallery', async () => {
    await clearSelectedCacheCategories({
      feedCache: false,
      profileCache: false,
      curationAndInbox: false,
      tempServiceData: false,
      pinnedPosts: false,
      imageBlobs: false,
      stockAndSw: false,
      galleryReservedImages: true,
      alsoRemoveGalleryLinks: true,
      nativeAndLinux: false,
    });
    const remaining = await getAllCachedImages();
    assert.equal(remaining.length, 0);
    assert.equal(localStorage.getItem('steem_uploaded_images_v2'), null);
    assert.equal(localStorage.getItem('steem_editor_source_links'), null);
  });

  // 6. Neutralino per-subdir freedBytes accounting (no triple counting)
  await check('buildNeutralinoAllowedPathSizes stores exact per-subdir sizes and skips protected entries', () => {
    const dirs: LinuxCacheDirEntry[] = [
      {
        id: 'org.ultraeditor.neutralino',
        label: '~/.cache/org.ultraeditor.neutralino',
        baseDir: '/home/u/.cache/org.ultraeditor.neutralino',
        cachePaths: ['/home/u/.cache/app/WebKitCache', '/home/u/.cache/app/Code Cache', '/home/u/.cache/app/GPUCache'],
        cachePathSizes: [
          { path: '/home/u/.cache/app/WebKitCache', sizeBytes: 1000, fileCount: 10 },
          { path: '/home/u/.cache/app/Code Cache', sizeBytes: 250, fileCount: 5 },
          { path: '/home/u/.cache/app/GPUCache', sizeBytes: 50, fileCount: 2 },
        ],
        sizeBytes: 1300,
        fileCount: 17,
        isCurrentApp: true,
        isProtectedInfo: false,
      },
      {
        id: 'neutralino-backup',
        label: 'backup',
        baseDir: '/home/u/.steem_writer_backup.json',
        cachePaths: ['/home/u/.steem_writer_backup.json'],
        sizeBytes: 9999,
        fileCount: 1,
        isCurrentApp: false,
        isProtectedInfo: true,
      },
    ];
    const map = buildNeutralinoAllowedPathSizes(dirs);
    assert.equal(map.size, 3);
    const total = Array.from(map.values()).reduce((a, b) => a + b, 0);
    assert.equal(total, 1300, `expected exact sum 1300 (no triple count), got ${total}`);
    assert.equal(map.has('/home/u/.steem_writer_backup.json'), false);
  });

  // 7. Cross-platform safe HTTP image cache targets (no blind /.cache/ wildcard)
  await check('computeSafeImageHttpCacheTargets handles Windows & POSIX paths without blind /.cache/ match', () => {
    const dirs: LinuxCacheDirEntry[] = [
      {
        id: 'app',
        label: 'app',
        baseDir: '/home/u/.cache/app',
        cachePaths: [
          'C:\\Users\\U\\AppData\\Local\\app\\EBWebView\\Default\\Cache',
          'C:\\Users\\U\\AppData\\Local\\app\\EBWebView\\Default\\Code Cache',
          '/home/u/.cache/other-tool/random-dir',
          '/home/u/.local/share/app/WebKitCache',
        ],
        sizeBytes: 400,
        fileCount: 4,
        isCurrentApp: true,
        isProtectedInfo: false,
      },
    ];
    const targets = computeSafeImageHttpCacheTargets(dirs);
    assert.deepEqual(targets, [
      'C:\\Users\\U\\AppData\\Local\\app\\EBWebView\\Default\\Cache',
      '/home/u/.local/share/app/WebKitCache',
    ]);
  });

  // 8. Static sanity check for src-tauri/src/lib.rs
  await check('src-tauri/src/lib.rs has balanced delimiters, cross-platform roots, and keeps IndexedDB protected', () => {
    const rs = fs.readFileSync('src-tauri/src/lib.rs', 'utf8');
    let braces = 0;
    let parens = 0;
    for (const ch of rs) {
      if (ch === '{') braces++;
      if (ch === '}') braces--;
      if (ch === '(') parens++;
      if (ch === ')') parens--;
    }
    assert.equal(braces, 0, `unbalanced braces: ${braces}`);
    assert.equal(parens, 0, `unbalanced parens: ${parens}`);
    for (const needle of [
      '"js.neutralino.sample"',
      '"dev-neu"',
      '"neutralino-linux_x64"',
      '"neutralino-linux_arm64"',
      '"webkitgtk"',
      '"local storage"',
      'LOCALAPPDATA',
      'APPDATA',
      'Library/Caches',
      'Library/WebKit',
      'app_data_dir',
      'app_config_dir',
      'temp_dir',
      'depth < 4',
      'locked_paths',
      'cache_path_sizes',
      'is_duplicate_or_orphan',
    ]) {
      assert.ok(rs.includes(needle), `missing ${needle} in src-tauri/src/lib.rs`);
    }
    assert.ok(!rs.includes('.clear_all_browsing_data()'), 'must NOT invoke destructive clear_all_browsing_data()');
  });

  // 9. Locale key sync check for new Stage 3 keys
  await check('All 4 locales contain new Stage 3 cache keys', () => {
    const keys = [
      'cacheCategoryTempService',
      'cacheCategoryTempServiceDesc',
      'cacheCategoryGalleryReserved',
      'cacheCategoryGalleryReservedDesc',
      'cacheAlsoRemoveGalleryLinks',
      'cachePartialBlobWarning',
      'cacheLockedPathsWarning',
      'linuxDirOrphanTag',
    ];
    for (const lang of ['uk', 'en', 'es', 'ko']) {
      const text = fs.readFileSync(`src/locales/${lang}.ts`, 'utf8');
      for (const k of keys) {
        assert.ok(text.includes(`"${k}"`), `missing ${k} in src/locales/${lang}.ts`);
      }
    }
  });

  console.log(`\nALL ${passed} STAGE 3 TESTS PASSED`);
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
