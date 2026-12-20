import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).localStorage = dom.window.localStorage;
(globalThis as any).CustomEvent = dom.window.CustomEvent;

import type { SteemPost } from '../src/types';
import {
  clearReaderTagCache,
  getAllTagBuckets,
  saveTagBucket,
} from '../src/services/readerCacheDb';
import {
  clearProfileCacheDb,
  getAllProfileCacheEntries,
  saveProfileCacheEntry,
} from '../src/services/profileCacheDb';
import {
  EMPTY_PROFILE_CACHE_ENTRY,
  useReaderProfileStore,
} from '../src/store/readerProfileStore';
import {
  applyReblogUpdater,
  applyVoteUpdater,
  incrementChildrenUpdater,
  makePostKey,
  patchPostAcrossCaches,
  removeVoteUpdater,
  setChildrenExactUpdater,
  type SteemPostPatchedDetail,
} from '../src/services/reader/postCachePatcher';

function makePost(author: string, permlink: string, children = 0): SteemPost {
  return {
    author,
    permlink,
    category: 'steem',
    title: `Title by ${author}`,
    body: 'Body text',
    json_metadata: '{}',
    created: '2026-12-20T00:00:00',
    active_votes: [],
    children,
    parent_author: '',
    parent_permlink: 'steem',
  };
}

async function run() {
  let passed = 0;
  const check = async (name: string, fn: () => void | Promise<void>) => {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  };

  await clearReaderTagCache();
  await clearProfileCacheDb();

  const alicePost = makePost('alice', 'same-link', 2);
  const bobPost = makePost('bob', 'same-link', 5);

  // Seed independent Feed DB bucket
  await saveTagBucket({
    tag: 'steem',
    posts: [alicePost, bobPost],
    cursor: { startAuthor: '', startPermlink: '', exhausted: false },
    daysLimit: 7,
    fetchedAt: Date.now(),
  });

  // Seed independent Profile DB + Zustand store
  const aliceEntry = {
    ...EMPTY_PROFILE_CACHE_ENTRY,
    blogPosts: [alicePost],
    authorPosts: [alicePost],
    comments: [bobPost],
    lastFetchedAt: Date.now(),
  };
  await saveProfileCacheEntry('alice', aliceEntry);
  useReaderProfileStore.setState({
    cacheOrder: ['alice'],
    cacheByUser: { alice: aliceEntry },
    isHydrated: true,
  });

  let feedPosts = [alicePost, bobPost];
  let curationPosts = [alicePost];
  let inboxPosts: SteemPost[] = [];
  let postComments: Record<string, SteemPost[]> = {
    [makePostKey('alice', 'same-link')]: [alicePost],
  };

  const events: SteemPostPatchedDetail[] = [];
  const onPatched = (ev: Event) => {
    events.push((ev as CustomEvent<SteemPostPatchedDetail>).detail);
  };
  window.addEventListener('steem-post-patched', onPatched);

  // 1. Comment increment syncs across Feed, Curation, Profile store, and BOTH DB caches (author-scoped!)
  await check('Comment patch increments only matching author/permlink across memory and both DB caches', async () => {
    const handle = patchPostAcrossCaches({
      author: '@Alice',
      permlink: 'same-link',
      updater: incrementChildrenUpdater(1),
      rollbackUpdater: incrementChildrenUpdater(-1),
      source: 'comment',
      setPosts: (fn) => { feedPosts = fn(feedPosts); },
      setCurationPosts: (fn) => { curationPosts = fn(curationPosts); },
      setInbox: (fn) => { inboxPosts = fn(inboxPosts); },
      setPostComments: (fn) => { postComments = fn(postComments); },
    });
    const dbRes = await handle.dbPromise;
    assert.equal(dbRes.updatedFeedBuckets, 1);
    assert.equal(dbRes.updatedProfileEntries, 1);

    assert.equal(feedPosts.find((p) => p.author === 'alice')?.children, 3);
    assert.equal(feedPosts.find((p) => p.author === 'bob')?.children, 5, 'bob/same-link must NOT be mutated');
    assert.equal(curationPosts[0].children, 3);
    assert.equal(useReaderProfileStore.getState().cacheByUser.alice.blogPosts[0].children, 3);
    assert.equal(useReaderProfileStore.getState().cacheByUser.alice.authorPosts[0].children, 3);
    assert.equal(useReaderProfileStore.getState().cacheByUser.alice.comments[0].children, 5);

    const feedDb = await getAllTagBuckets();
    assert.equal(feedDb[0].posts.find((p) => p.author === 'alice')?.children, 3);
    assert.equal(feedDb[0].posts.find((p) => p.author === 'bob')?.children, 5);
    const profDb = await getAllProfileCacheEntries();
    assert.equal(profDb[0].entry.blogPosts[0].children, 3);
    assert.ok(events.some((e) => e.key === 'alice/same-link' && e.patch.children === 3));

    // 2. Rollback reverts cleanly everywhere
    await handle.rollback();
    assert.equal(feedPosts.find((p) => p.author === 'alice')?.children, 2);
    assert.equal(curationPosts[0].children, 2);
    assert.equal(useReaderProfileStore.getState().cacheByUser.alice.blogPosts[0].children, 2);
    const feedDbAfter = await getAllTagBuckets();
    assert.equal(feedDbAfter[0].posts.find((p) => p.author === 'alice')?.children, 2);
    const profDbAfter = await getAllProfileCacheEntries();
    assert.equal(profDbAfter[0].entry.blogPosts[0].children, 2);
  });

  // 3. Vote patch & rollback across both DB caches
  await check('Vote patch persists in both DB caches and rollback removes voter cleanly', async () => {
    const handle = patchPostAcrossCaches({
      author: 'alice',
      permlink: 'same-link',
      updater: applyVoteUpdater('carol', 10000),
      rollbackUpdater: removeVoteUpdater('carol'),
      source: 'vote',
      setPosts: (fn) => { feedPosts = fn(feedPosts); },
    });
    await handle.dbPromise;
    assert.equal(feedPosts.find((p) => p.author === 'alice')?.active_votes?.length, 1);
    assert.equal(useReaderProfileStore.getState().cacheByUser.alice.blogPosts[0].active_votes?.length, 1);

    await handle.rollback();
    assert.equal(feedPosts.find((p) => p.author === 'alice')?.active_votes?.length, 0);
    assert.equal(useReaderProfileStore.getState().cacheByUser.alice.blogPosts[0].active_votes?.length, 0);
    const profDb = await getAllProfileCacheEntries();
    assert.equal(profDb[0].entry.blogPosts[0].active_votes?.length, 0);
  });

  // 4. Exact children reconciliation & reblog idempotency
  await check('setChildrenExactUpdater and applyReblogUpdater stay exact and idempotent', async () => {
    const h1 = patchPostAcrossCaches({
      author: 'alice',
      permlink: 'same-link',
      updater: setChildrenExactUpdater(9),
      setPosts: (fn) => { feedPosts = fn(feedPosts); },
    });
    await h1.dbPromise;
    assert.equal(feedPosts.find((p) => p.author === 'alice')?.children, 9);
    assert.equal(useReaderProfileStore.getState().cacheByUser.alice.blogPosts[0].children, 9);

    const h2 = patchPostAcrossCaches({
      author: 'alice',
      permlink: 'same-link',
      updater: applyReblogUpdater('dave'),
      setPosts: (fn) => { feedPosts = fn(feedPosts); },
    });
    await h2.dbPromise;
    const h3 = patchPostAcrossCaches({
      author: 'alice',
      permlink: 'same-link',
      updater: applyReblogUpdater('Dave'),
      setPosts: (fn) => { feedPosts = fn(feedPosts); },
    });
    await h3.dbPromise;
    assert.deepEqual(feedPosts.find((p) => p.author === 'alice')?.reblogged_by, ['dave']);
  });

  // 5. Independence: clearing feed cache does NOT erase profile cache
  await check('Clearing feedCache leaves profileCache completely intact', async () => {
    await clearReaderTagCache();
    assert.equal((await getAllTagBuckets()).length, 0);
    const profEntries = await getAllProfileCacheEntries();
    assert.equal(profEntries.length, 1);
    assert.equal(profEntries[0].entry.blogPosts[0].author, 'alice');
  });

  // 6. No window.alert in useReaderActions and locale key present in all 4 languages
  await check('useReaderActions has no alert() and readerUsernameRequired is synced across 4 locales', () => {
    const actionsCode = fs.readFileSync('src/hooks/reader/useReaderActions.ts', 'utf8');
    assert.ok(!/\balert\s*\(/.test(actionsCode), 'window.alert must not remain in useReaderActions.ts');
    for (const lang of ['uk', 'en', 'es', 'ko']) {
      const loc = fs.readFileSync(`src/locales/${lang}.ts`, 'utf8');
      assert.ok(loc.includes('"readerUsernameRequired"'), `missing readerUsernameRequired in ${lang}.ts`);
    }
  });

  window.removeEventListener('steem-post-patched', onPatched);
  console.log(`\nALL ${passed} STAGE 4 TESTS PASSED`);
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
