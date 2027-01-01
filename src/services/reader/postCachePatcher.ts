import type { SteemPost } from '../../types';
import { getAllTagBuckets, saveTagBucket } from '../readerCacheDb';
import { getAllProfileCacheEntries, saveProfileCacheEntry } from '../profileCacheDb';
import { useReaderProfileStore } from '../../store/readerProfileStore';

export type PostUpdater = (post: SteemPost) => SteemPost;

export interface SteemPostPatchedDetail {
  key: string;
  author: string;
  permlink: string;
  patch: Partial<SteemPost>;
  source?: string;
  timestamp: number;
}

export interface PatchPostAcrossCachesOptions {
  author: string;
  permlink: string;
  updater: PostUpdater;
  rollbackUpdater?: PostUpdater;
  source?: string;
  setPosts?: (fn: (prev: SteemPost[]) => SteemPost[]) => void;
  setCurationPosts?: (fn: (prev: SteemPost[]) => SteemPost[]) => void;
  setInbox?: (fn: (prev: SteemPost[]) => SteemPost[]) => void;
  setPostComments?: (
    fn: (prev: Record<string, SteemPost[]>) => Record<string, SteemPost[]>,
  ) => void;
  /** Optional async persistence toggle (defaults to true). */
  persistToDb?: boolean;
}

export interface PatchPostHandle {
  key: string;
  dbPromise: Promise<{ updatedFeedBuckets: number; updatedProfileEntries: number }>;
  rollback: () => Promise<void>;
}

export function normalizeAuthor(author: string | null | undefined): string {
  return (author || '').trim().replace(/^@+/, '').toLowerCase();
}

export function makePostKey(author: string, permlink: string): string {
  return `${normalizeAuthor(author)}/${permlink}`;
}

export function matchesPostKey(post: SteemPost, author: string, permlink: string): boolean {
  return normalizeAuthor(post.author) === normalizeAuthor(author) && post.permlink === permlink;
}

export function patchPostList(
  list: SteemPost[],
  author: string,
  permlink: string,
  updater: PostUpdater,
): { list: SteemPost[]; changed: boolean; before?: SteemPost; after?: SteemPost } {
  let changed = false;
  let before: SteemPost | undefined;
  let after: SteemPost | undefined;

  const next = list.map((post) => {
    if (!matchesPostKey(post, author, permlink)) return post;
    const updated = updater(post);
    if (updated === post) return post;
    changed = true;
    if (!before) before = post;
    after = updated;
    return updated;
  });

  return { list: changed ? next : list, changed, before, after };
}

export function patchCommentsRecord(
  commentsMap: Record<string, SteemPost[]>,
  author: string,
  permlink: string,
  updater: PostUpdater,
): { map: Record<string, SteemPost[]>; changed: boolean; before?: SteemPost; after?: SteemPost } {
  let changed = false;
  let before: SteemPost | undefined;
  let after: SteemPost | undefined;
  const next: Record<string, SteemPost[]> = { ...commentsMap };

  for (const key of Object.keys(next)) {
    const res = patchPostList(next[key], author, permlink, updater);
    if (res.changed) {
      changed = true;
      next[key] = res.list;
      if (!before && res.before) before = res.before;
      if (!after && res.after) after = res.after;
    }
  }

  return { map: changed ? next : commentsMap, changed, before, after };
}

export function incrementChildrenUpdater(delta: number): PostUpdater {
  return (post) => ({
    ...post,
    children: Math.max(0, (post.children || 0) + delta),
  });
}

export function setChildrenExactUpdater(count: number): PostUpdater {
  const safeCount = Math.max(0, count);
  return (post) => (post.children === safeCount ? post : { ...post, children: safeCount });
}

export function applyVoteUpdater(voter: string, weight: number): PostUpdater {
  const cleanVoter = normalizeAuthor(voter);
  return (post) => {
    if (!cleanVoter) return post;
    const existing = post.active_votes || [];
    if (weight === 0) {
      const filtered = existing.filter((v) => normalizeAuthor(v.voter) !== cleanVoter);
      if (filtered.length === existing.length) return post;
      return {
        ...post,
        active_votes: filtered,
      };
    }
    const existingIdx = existing.findIndex((v) => normalizeAuthor(v.voter) === cleanVoter);
    if (existingIdx !== -1) {
      const prevVote = existing[existingIdx] || {};
      if (prevVote.weight === weight && prevVote.percent === weight) {
        return post;
      }
      const updated = [...existing];
      updated[existingIdx] = { ...prevVote, weight, percent: weight };
      return {
        ...post,
        active_votes: updated,
      };
    }
    return {
      ...post,
      active_votes: [...existing, { voter: cleanVoter, weight, percent: weight }],
    };
  };
}

export function removeVoteUpdater(voter: string): PostUpdater {
  const cleanVoter = normalizeAuthor(voter);
  return (post) => {
    if (!cleanVoter) return post;
    const existing = post.active_votes || [];
    const filtered = existing.filter((v) => normalizeAuthor(v.voter) !== cleanVoter);
    if (filtered.length === existing.length) return post;
    return {
      ...post,
      active_votes: filtered,
    };
  };
}

export function applyReblogUpdater(account: string): PostUpdater {
  const cleanAcc = normalizeAuthor(account);
  return (post) => {
    if (!cleanAcc) return post;
    const existing = post.reblogged_by || [];
    if (existing.some((a) => normalizeAuthor(a) === cleanAcc)) return post;
    return {
      ...post,
      reblogged_by: [...existing, cleanAcc],
    };
  };
}

export function computeDiffPatch(before?: SteemPost, after?: SteemPost): Partial<SteemPost> {
  if (!before || !after) return {};
  const diff: Partial<SteemPost> = {};
  if (before.children !== after.children) diff.children = after.children;
  if (before.active_votes !== after.active_votes) diff.active_votes = after.active_votes;
  if (before.body !== after.body) diff.body = after.body;
  if (before.title !== after.title) diff.title = after.title;
  if (before.pending_payout_value !== after.pending_payout_value) {
    diff.pending_payout_value = after.pending_payout_value;
  }
  if (before.reblogged_by !== after.reblogged_by) diff.reblogged_by = after.reblogged_by;
  return diff;
}

export function emitPostPatched(detail: SteemPostPatchedDetail): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent<SteemPostPatchedDetail>('steem-post-patched', { detail }));
  }
}

/**
 * Updates matching existing entries in BOTH independent IndexedDB databases
 * (`steem_reader_feed_cache_v1` and `steem_reader_profile_cache_v1`) without
 * merging stores or inserting duplicates.
 */
export async function patchPostsAcrossDbCaches(
  author: string,
  permlink: string,
  updater: PostUpdater,
  skipProfileUsernames?: Set<string>,
): Promise<{
  updatedFeedBuckets: number;
  updatedProfileEntries: number;
  sampleBefore?: SteemPost;
  sampleAfter?: SteemPost;
}> {
  let updatedFeedBuckets = 0;
  let updatedProfileEntries = 0;
  let sampleBefore: SteemPost | undefined;
  let sampleAfter: SteemPost | undefined;

  const [buckets, profileEntries] = await Promise.all([
    getAllTagBuckets().catch(() => []),
    getAllProfileCacheEntries().catch(() => []),
  ]);

  const writes: Promise<void>[] = [];

  for (const bucket of buckets) {
    if (!bucket || !Array.isArray(bucket.posts)) continue;
    const res = patchPostList(bucket.posts, author, permlink, updater);
    if (res.changed) {
      updatedFeedBuckets += 1;
      if (!sampleBefore && res.before) sampleBefore = res.before;
      if (!sampleAfter && res.after) sampleAfter = res.after;
      writes.push(
        saveTagBucket({
          ...bucket,
          posts: res.list,
        }),
      );
    }
  }

  for (const rec of profileEntries) {
    if (!rec || !rec.entry) continue;
    if (skipProfileUsernames && skipProfileUsernames.has(normalizeAuthor(rec.username))) {
      updatedProfileEntries += 1;
      continue;
    }
    const entry = rec.entry;
    const blogRes = patchPostList(entry.blogPosts || [], author, permlink, updater);
    const postsRes = patchPostList(entry.authorPosts || [], author, permlink, updater);
    const commentsRes = patchPostList(entry.comments || [], author, permlink, updater);

    if (blogRes.changed || postsRes.changed || commentsRes.changed) {
      updatedProfileEntries += 1;
      const before = blogRes.before || postsRes.before || commentsRes.before;
      const after = blogRes.after || postsRes.after || commentsRes.after;
      if (!sampleBefore && before) sampleBefore = before;
      if (!sampleAfter && after) sampleAfter = after;

      writes.push(
        saveProfileCacheEntry(rec.username, {
          ...entry,
          blogPosts: blogRes.list,
          authorPosts: postsRes.list,
          comments: commentsRes.list,
        }),
      );
    }
  }

  if (writes.length > 0) {
    await Promise.allSettled(writes);
  }

  return { updatedFeedBuckets, updatedProfileEntries, sampleBefore, sampleAfter };
}

/**
 * Coordinates an optimistic post mutation across all in-memory slices (Feed, Curation,
 * Inbox, open Comments, Profile store) and both independent IndexedDB caches.
 * Returns a rollback handle to revert cleanly if a blockchain transaction fails.
 */
export function patchPostAcrossCaches(options: PatchPostAcrossCachesOptions): PatchPostHandle {
  const {
    author,
    permlink,
    updater,
    rollbackUpdater,
    source,
    setPosts,
    setCurationPosts,
    setInbox,
    setPostComments,
    persistToDb = true,
  } = options;

  const key = makePostKey(author, permlink);
  const snapshots = {
    before: undefined as SteemPost | undefined,
    after: undefined as SteemPost | undefined,
  };

  const applyToMemory = (fn: PostUpdater, captureSnapshot: boolean) => {
    setPosts?.((prev) => {
      const res = patchPostList(prev, author, permlink, fn);
      if (captureSnapshot && res.changed) {
        if (!snapshots.before && res.before) snapshots.before = res.before;
        if (!snapshots.after && res.after) snapshots.after = res.after;
      }
      return res.list;
    });

    setCurationPosts?.((prev) => {
      const res = patchPostList(prev, author, permlink, fn);
      if (captureSnapshot && res.changed) {
        if (!snapshots.before && res.before) snapshots.before = res.before;
        if (!snapshots.after && res.after) snapshots.after = res.after;
      }
      return res.list;
    });

    setInbox?.((prev) => {
      const res = patchPostList(prev, author, permlink, fn);
      if (captureSnapshot && res.changed) {
        if (!snapshots.before && res.before) snapshots.before = res.before;
        if (!snapshots.after && res.after) snapshots.after = res.after;
      }
      return res.list;
    });

    setPostComments?.((prev) => {
      const res = patchCommentsRecord(prev, author, permlink, fn);
      if (captureSnapshot && res.changed) {
        if (!snapshots.before && res.before) snapshots.before = res.before;
        if (!snapshots.after && res.after) snapshots.after = res.after;
      }
      return res.map;
    });

    const profileStore = useReaderProfileStore.getState();
    const patchedKeys = profileStore.patchPost(author, permlink, (post) => {
      const updated = fn(post);
      if (captureSnapshot && updated !== post) {
        if (!snapshots.before) snapshots.before = post;
        if (!snapshots.after) snapshots.after = updated;
      }
      return updated;
    });
    return new Set(patchedKeys.map((k) => normalizeAuthor(k)));
  };

  const patchedProfileKeys = applyToMemory(updater, true);

  const initialDiff = computeDiffPatch(snapshots.before, snapshots.after);
  if (Object.keys(initialDiff).length > 0) {
    emitPostPatched({
      key,
      author: normalizeAuthor(author),
      permlink,
      patch: initialDiff,
      source,
      timestamp: Date.now(),
    });
  }

  const dbPromise = persistToDb
    ? patchPostsAcrossDbCaches(author, permlink, updater, patchedProfileKeys).then((res) => {
        if (Object.keys(initialDiff).length === 0 && res.sampleBefore && res.sampleAfter) {
          const dbDiff = computeDiffPatch(res.sampleBefore, res.sampleAfter);
          if (Object.keys(dbDiff).length > 0) {
            emitPostPatched({
              key,
              author: normalizeAuthor(author),
              permlink,
              patch: dbDiff,
              source,
              timestamp: Date.now(),
            });
          }
        }
        return {
          updatedFeedBuckets: res.updatedFeedBuckets,
          updatedProfileEntries: res.updatedProfileEntries,
        };
      })
    : Promise.resolve({ updatedFeedBuckets: 0, updatedProfileEntries: 0 });

  const rollback = async () => {
    const revertFn: PostUpdater = rollbackUpdater
      ? rollbackUpdater
      : (current) => (snapshots.before ? { ...current, ...computeDiffPatch(current, snapshots.before) } : current);

    const prevAfter = snapshots.after;
    const rolledBackProfileKeys = applyToMemory(revertFn, false);

    if (persistToDb) {
      await dbPromise.catch(() => {});
      await patchPostsAcrossDbCaches(author, permlink, revertFn, rolledBackProfileKeys);
    }

    const revertDiff =
      snapshots.before && prevAfter
        ? computeDiffPatch(prevAfter, snapshots.before)
        : {};
    emitPostPatched({
      key,
      author: normalizeAuthor(author),
      permlink,
      patch: revertDiff,
      source: source ? `${source}:rollback` : 'rollback',
      timestamp: Date.now(),
    });
  };

  return { key, dbPromise, rollback };
}
