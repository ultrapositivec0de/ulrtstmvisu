import { SteemPost, ReaderConfig } from '../../types';
import {
  ReaderTagCacheBucket,
  normalizeCacheTagKey,
} from '../../services/readerCacheDb';

export interface FetchProgressState {
  currentTag: string;
  completed: number;
  total: number;
}

export const SESSION_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

interface CachedPostParseMeta {
  rawMeta: SteemPost['json_metadata'];
  rawCreated: string;
  tags: string[];
  createdMs: number;
}

const postParseMetaCache = new WeakMap<SteemPost, CachedPostParseMeta>();

function getPostParseMeta(post: SteemPost): CachedPostParseMeta {
  const existing = postParseMetaCache.get(post);
  if (
    existing &&
    existing.rawMeta === post.json_metadata &&
    existing.rawCreated === post.created
  ) {
    return existing;
  }

  const tags = new Set<string>();
  if (post.category) {
    tags.add(String(post.category).trim().toLowerCase());
  }
  if (post.parent_permlink && (!post.parent_author || post.parent_author === '')) {
    tags.add(String(post.parent_permlink).trim().toLowerCase());
  }
  if (post.json_metadata) {
    try {
      const meta =
        typeof post.json_metadata === 'string'
          ? JSON.parse(post.json_metadata)
          : post.json_metadata;
      if (meta && Array.isArray(meta.tags)) {
        for (const t of meta.tags) {
          if (typeof t === 'string' && t.trim()) {
            tags.add(t.trim().replace(/^#+/, '').toLowerCase());
          }
        }
      }
    } catch {
      // Ignore malformed json_metadata
    }
  }

  const createdMs = new Date(post.created + 'Z').getTime();
  const computed: CachedPostParseMeta = {
    rawMeta: post.json_metadata,
    rawCreated: post.created,
    tags: Array.from(tags),
    createdMs: Number.isFinite(createdMs) ? createdMs : 0,
  };
  postParseMetaCache.set(post, computed);
  return computed;
}

export function parseTagsInput(raw: string): string[] {
  return Array.from(
    new Set(
      (raw || '')
        .split(/[\s,#]+/)
        .map((s) => s.trim().replace(/^[#@]+/, '').toLowerCase())
        .filter(Boolean),
    ),
  );
}

export function getPostNormalizedTags(post: SteemPost): string[] {
  return getPostParseMeta(post).tags;
}

export function postMatchesTag(post: SteemPost, queryTag: string): boolean {
  const clean = (queryTag || '').trim().replace(/^[#@]+/, '').toLowerCase();
  if (!clean || clean === '__all__') return true;
  return getPostNormalizedTags(post).includes(clean);
}

export function filterPostsForTag(
  rawList: SteemPost[],
  tagKey: string,
  currentConfig: ReaderConfig,
  mutedUsers: string[],
): SteemPost[] {
  const now = Date.now();
  const limitTime = now - currentConfig.daysLimit * 24 * 60 * 60 * 1000;
  const normalizedKey = normalizeCacheTagKey(tagKey);

  const uniqueMap = new Map<string, SteemPost>();
  for (const post of rawList) {
    const key = `${post.author}/${post.permlink}`;
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, post);
    }
  }

  let filtered = Array.from(uniqueMap.values()).filter((post) => {
    const createdMs = getPostParseMeta(post).createdMs;
    if (createdMs > 0 && createdMs < limitTime) return false;
    if (normalizedKey !== '__all__' && !postMatchesTag(post, normalizedKey)) return false;
    if (currentConfig.blackList.includes(post.author)) return false;
    if (currentConfig.excludeMuted && mutedUsers.includes(post.author)) return false;
    if (currentConfig.onlyWhitelist && !currentConfig.whiteList.includes(post.author)) {
      return false;
    }
    return true;
  });

  filtered.sort((a, b) => getPostParseMeta(b).createdMs - getPostParseMeta(a).createdMs);

  const userCounts: Record<string, number> = {};
  filtered = filtered.filter((post) => {
    userCounts[post.author] = (userCounts[post.author] || 0) + 1;
    return userCounts[post.author] <= currentConfig.limitPerUser;
  });

  return filtered;
}

export function hydrateActivePostsFromMap(
  map: Record<string, ReaderTagCacheBucket>,
  config: ReaderConfig,
  mutedUsers: string[],
): {
  posts: SteemPost[];
  activeKeys: string[];
  hasInitiated: boolean;
  hasMore: boolean;
} {
  const initialTags = parseTagsInput((config.tags || []).join(' '));
  if (initialTags.length === 0) {
    return { posts: [], activeKeys: [], hasInitiated: false, hasMore: false };
  }

  const seen = new Set<string>();
  const hydrated: SteemPost[] = [];
  let matchedAny = false;
  const activeKeys: string[] = [];

  for (const t of initialTags) {
    const key = normalizeCacheTagKey(t);
    activeKeys.push(key);
    const bucket = map[key];
    if (bucket && bucket.posts.length > 0) {
      matchedAny = true;
      const filtered = filterPostsForTag(bucket.posts, key, config, mutedUsers);
      for (const post of filtered) {
        const pKey = `${post.author}/${post.permlink}`;
        if (!seen.has(pKey)) {
          seen.add(pKey);
          hydrated.push(post);
        }
      }
    }
  }

  if (!matchedAny) {
    return { posts: [], activeKeys: [], hasInitiated: false, hasMore: false };
  }

  const hasMore = activeKeys.some((k) => !map[k]?.cursor?.exhausted);
  return {
    posts: hydrated,
    activeKeys,
    hasInitiated: true,
    hasMore,
  };
}

export function bucketMapsMatch(
  a: Record<string, ReaderTagCacheBucket>,
  b: Record<string, ReaderTagCacheBucket>,
): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (!b[k]) return false;
    if (a[k].fetchedAt !== b[k].fetchedAt || a[k].posts.length !== b[k].posts.length) {
      return false;
    }
  }
  return true;
}

export function mergePostsFromTagKeys(
  activeKeys: string[],
  bucketsMap: Record<string, ReaderTagCacheBucket>,
  config: ReaderConfig,
  mutedUsers: string[],
): { posts: SteemPost[]; hasBuckets: boolean } {
  const seen = new Set<string>();
  const merged: SteemPost[] = [];
  let hasBuckets = false;
  for (const key of activeKeys) {
    const bucket = bucketsMap[key];
    if (!bucket) continue;
    hasBuckets = true;
    const filtered = filterPostsForTag(bucket.posts, key, config, mutedUsers);
    for (const p of filtered) {
      const pk = `${p.author}/${p.permlink}`;
      if (!seen.has(pk)) {
        seen.add(pk);
        merged.push(p);
      }
    }
  }
  return { posts: merged, hasBuckets };
}
