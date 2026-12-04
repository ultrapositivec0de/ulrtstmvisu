import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  saveTagBucket,
  preloadReaderTagCache,
  getTagBucketsSnapshotMap,
  hasTagCacheHydrated,
  clearReaderTagCache,
} from '../src/services/readerCacheDb';
import {
  filterPostsForTag,
  getPostNormalizedTags,
} from '../src/hooks/reader/useReaderFeedData';
import { computeBottomBarVisibility } from '../src/services/device/deviceService';
import type { ReaderConfig, SteemPost } from '../src/types';

function makePost(overrides: Partial<SteemPost> = {}): SteemPost {
  const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, '');
  return {
    post_id: 1,
    author: 'alice',
    permlink: 'hello-world',
    category: 'ukraine',
    parent_author: '',
    parent_permlink: 'ukraine',
    title: 'Hello World',
    body: 'Body text',
    json_metadata: JSON.stringify({ tags: ['ukraine', 'steem'] }),
    created: nowIso,
    depth: 0,
    children: 0,
    net_rshares: 0,
    is_paidout: false,
    payout_at: nowIso,
    payout: 0,
    pending_payout_value: '0.000 SBD',
    author_payout_value: '0.000 SBD',
    curator_payout_value: '0.000 SBD',
    promoted: '0.000 SBD',
    replies: [],
    active_votes: [],
    url: '/ukraine/@alice/hello-world',
    ...overrides,
  };
}

const TEST_CONFIG: ReaderConfig = {
  tags: ['ukraine'],
  favoriteTags: ['ukraine'],
  daysLimit: 7,
  limitPerUser: 2,
  blackList: [],
  whiteList: [],
  onlyWhitelist: false,
  excludeMuted: true,
  fontSize: 16,
  fontWeight: 400,
  hideImages: false,
  blurNsfw: true,
  autoShowInbox: false,
  autoLoadComments: false,
  loadFeedWithoutTag: false,
};

async function main() {
  // 1. Reader tag cache synchronous snapshot + preload hydration
  await clearReaderTagCache();
  const samplePost = makePost({ permlink: 'cached-1' });
  await saveTagBucket({
    tag: 'ukraine',
    posts: [samplePost],
    cursor: { startAuthor: 'alice', startPermlink: 'cached-1', exhausted: false },
    daysLimit: 7,
    fetchedAt: Date.now(),
  });

  await preloadReaderTagCache();
  assert.equal(hasTagCacheHydrated(), true);
  const snapshotMap = getTagBucketsSnapshotMap();
  assert.ok(snapshotMap.ukraine);
  assert.equal(snapshotMap.ukraine.posts.length, 1);
  assert.equal(snapshotMap.ukraine.posts[0].permlink, 'cached-1');
  await clearReaderTagCache();

  // 2. WeakMap post parse memoization & tag filtering accuracy
  const postA = makePost({
    author: 'alice',
    permlink: 'p1',
    json_metadata: JSON.stringify({ tags: ['ukraine', 'blog'] }),
  });
  const postB = makePost({
    author: 'alice',
    permlink: 'p2',
    created: '2020-01-01T00:00:00',
    json_metadata: JSON.stringify({ tags: ['ukraine'] }),
  });
  assert.deepEqual(getPostNormalizedTags(postA), ['ukraine', 'blog']);
  // Mutate json_metadata reference on same object -> cache must invalidate safely
  postA.json_metadata = JSON.stringify({ tags: ['ukraine', 'photography'] });
  assert.deepEqual(getPostNormalizedTags(postA), ['ukraine', 'photography']);

  const filtered = filterPostsForTag([postA, postB], 'ukraine', TEST_CONFIG, []);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].permlink, 'p1');

  // 3. Portrait mobile browser keeps bottom bar even when browser chrome shrinks height to 470px
  assert.equal(
    computeBottomBarVisibility({
      isNativeDesktop: false,
      isMobileLayout: true,
      isKeyboardOpen: false,
      screenOrientation: 'portrait',
      viewportHeight: 470,
      viewportWidth: 390,
      formFactor: 'phone',
      isTouchDevice: true,
      isMobileBrowser: true,
      layoutPreference: 'auto',
    }),
    true,
  );

  // Still hides in landscape, desktop native, open keyboard, or extreme tiny height (<420px)
  assert.equal(
    computeBottomBarVisibility({
      isNativeDesktop: false,
      isMobileLayout: true,
      isKeyboardOpen: false,
      screenOrientation: 'landscape',
      viewportHeight: 470,
      viewportWidth: 840,
      formFactor: 'phone',
      isTouchDevice: true,
      isMobileBrowser: true,
      layoutPreference: 'auto',
    }),
    false,
  );
  assert.equal(
    computeBottomBarVisibility({
      isNativeDesktop: false,
      isMobileLayout: true,
      isKeyboardOpen: false,
      screenOrientation: 'portrait',
      viewportHeight: 390,
      viewportWidth: 360,
      formFactor: 'phone',
      isTouchDevice: true,
      isMobileBrowser: true,
      layoutPreference: 'auto',
    }),
    false,
  );

  // 4. Static audit of lifecycle hooks, preload, and clean fallback
  const root = process.cwd();
  const vvSrc = fs.readFileSync(path.join(root, 'src/hooks/useVisualViewport.ts'), 'utf8');
  const storeSrc = fs.readFileSync(path.join(root, 'src/store/deviceStore.ts'), 'utf8');
  const readerScreenSrc = fs.readFileSync(
    path.join(root, 'src/components/screens/ReaderScreen.tsx'),
    'utf8',
  );
  const readerSrc = fs.readFileSync(path.join(root, 'src/components/Reader.tsx'), 'utf8');

  assert.match(vvSrc, /addEventListener\('visibilitychange'/);
  assert.match(vvSrc, /addEventListener\('pageshow'/);
  assert.match(vvSrc, /addEventListener\('focus'/);
  assert.match(vvSrc, /removeEventListener\('focusout', onFocusOut\)/);
  assert.match(storeSrc, /hasDocFocus/);
  assert.match(storeSrc, /isDocVisible/);
  assert.match(readerScreenSrc, /preloadReaderTagCache/);
  assert.match(readerScreenSrc, /useReaderProfileStore\.getState\(\)\.hydrateFromDb/);
  assert.ok(!/fallback=\{null\}/.test(readerScreenSrc), 'ReaderScreen must render a visible loader fallback');
  assert.ok(!/AnimatePresence/.test(readerSrc), 'Reader.tsx should not wrap view switches in no-op AnimatePresence');

  console.log('Reader cache preload & mobile viewport bottom-bar sync tests passed!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
