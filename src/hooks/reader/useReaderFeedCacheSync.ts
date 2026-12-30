import { useEffect, useCallback, useRef } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { SteemPost, ReaderConfig } from '../../types';
import {
  ReaderTagCacheBucket,
  normalizeCacheTagKey,
  getAllTagBuckets,
  hasTagCacheHydrated,
  saveTagBucket,
  clearReaderTagCache,
} from '../../services/readerCacheDb';
import {
  matchesPostKey,
  type SteemPostPatchedDetail,
} from '../../services/reader/postCachePatcher';
import {
  type FetchProgressState,
  bucketMapsMatch,
  hydrateActivePostsFromMap,
} from './readerFeedUtils';

interface UseReaderFeedCacheSyncParams {
  config: ReaderConfig;
  mutedUsers: string[];
  tagBucketsRef: MutableRefObject<Record<string, ReaderTagCacheBucket>>;
  activeTagsRef: MutableRefObject<string[]>;
  fetchRequestIdRef: MutableRefObject<number>;
  setPosts: Dispatch<SetStateAction<SteemPost[]>>;
  setCachedTagBuckets: Dispatch<SetStateAction<Record<string, ReaderTagCacheBucket>>>;
  setSelectedCacheTags: Dispatch<SetStateAction<string[]>>;
  setHasMoreFeed: Dispatch<SetStateAction<boolean>>;
  setLoading: Dispatch<SetStateAction<boolean>>;
  setFetchProgress: Dispatch<SetStateAction<FetchProgressState | null>>;
  setHasInitiatedFeed: Dispatch<SetStateAction<boolean>>;
}

export function useReaderFeedCacheSync({
  config,
  mutedUsers,
  tagBucketsRef,
  activeTagsRef,
  fetchRequestIdRef,
  setPosts,
  setCachedTagBuckets,
  setSelectedCacheTags,
  setHasMoreFeed,
  setLoading,
  setFetchProgress,
  setHasInitiatedFeed,
}: UseReaderFeedCacheSyncParams) {
  const configRef = useRef(config);
  const mutedRef = useRef(mutedUsers);
  configRef.current = config;
  mutedRef.current = mutedUsers;

  useEffect(() => {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('steem_cached_posts');
      }
    } catch {
      // Ignore storage cleanup error
    }

    let cancelled = false;
    if (!hasTagCacheHydrated() || Object.keys(tagBucketsRef.current).length === 0) {
      getAllTagBuckets().then((buckets) => {
        if (cancelled || buckets.length === 0) return;
        const map: Record<string, ReaderTagCacheBucket> = {};
        for (const b of buckets) {
          if (b && b.tag) map[b.tag] = b;
        }
        if (bucketMapsMatch(tagBucketsRef.current, map)) return;

        tagBucketsRef.current = map;
        setCachedTagBuckets(map);

        const hydrated = hydrateActivePostsFromMap(map, configRef.current, mutedRef.current);
        if (hydrated.hasInitiated) {
          activeTagsRef.current = hydrated.activeKeys;
          setPosts(hydrated.posts);
          setHasInitiatedFeed(true);
          setHasMoreFeed(hydrated.hasMore);
        }
      });
    }

    const handleExternalFeedCacheCleared = () => {
      fetchRequestIdRef.current++;
      tagBucketsRef.current = {};
      activeTagsRef.current = [];
      setCachedTagBuckets({});
      setSelectedCacheTags([]);
      setPosts([]);
      setHasMoreFeed(false);
      setLoading(false);
      setFetchProgress(null);
      setHasInitiatedFeed(false);
    };
    window.addEventListener('steem-feed-cache-cleared', handleExternalFeedCacheCleared);

    const handlePostPatched = (ev: Event) => {
      const detail = (ev as CustomEvent<SteemPostPatchedDetail>).detail;
      if (!detail || !detail.author || !detail.permlink || !detail.patch) return;
      if (Object.keys(detail.patch).length === 0) return;

      setPosts((prev) => {
        let changed = false;
        const next = prev.map((p) => {
          if (!matchesPostKey(p, detail.author, detail.permlink)) return p;
          changed = true;
          return { ...p, ...detail.patch };
        });
        return changed ? next : prev;
      });

      const currentMap = tagBucketsRef.current;
      let anyBucketChanged = false;
      const nextMap: Record<string, ReaderTagCacheBucket> = { ...currentMap };
      for (const bucketKey of Object.keys(currentMap)) {
        const bucket = currentMap[bucketKey];
        if (!bucket || !Array.isArray(bucket.posts)) continue;
        let bucketChanged = false;
        const patchedPosts = bucket.posts.map((p) => {
          if (!matchesPostKey(p, detail.author, detail.permlink)) return p;
          bucketChanged = true;
          return { ...p, ...detail.patch };
        });
        if (bucketChanged) {
          anyBucketChanged = true;
          nextMap[bucketKey] = { ...bucket, posts: patchedPosts };
        }
      }
      if (anyBucketChanged) {
        tagBucketsRef.current = nextMap;
        setCachedTagBuckets(nextMap);
      }
    };
    window.addEventListener('steem-post-patched', handlePostPatched);

    return () => {
      cancelled = true;
      window.removeEventListener('steem-feed-cache-cleared', handleExternalFeedCacheCleared);
      window.removeEventListener('steem-post-patched', handlePostPatched);
    };
  }, [
    activeTagsRef,
    fetchRequestIdRef,
    setCachedTagBuckets,
    setFetchProgress,
    setHasInitiatedFeed,
    setHasMoreFeed,
    setLoading,
    setPosts,
    setSelectedCacheTags,
    tagBucketsRef,
  ]);

  const persistBucket = useCallback(
    (bucket: ReaderTagCacheBucket) => {
      const key = normalizeCacheTagKey(bucket.tag);
      const updated: ReaderTagCacheBucket = { ...bucket, tag: key };
      tagBucketsRef.current = { ...tagBucketsRef.current, [key]: updated };
      setCachedTagBuckets((prev) => ({ ...prev, [key]: updated }));
      void saveTagBucket(updated);
    },
    [setCachedTagBuckets, tagBucketsRef],
  );

  const toggleSelectedCacheTag = useCallback(
    (tagKey: string) => {
      const norm = normalizeCacheTagKey(tagKey);
      setSelectedCacheTags((prev) =>
        prev.includes(norm) ? prev.filter((t) => t !== norm) : [...prev, norm],
      );
    },
    [setSelectedCacheTags],
  );

  const clearSelectedCacheTags = useCallback(() => {
    setSelectedCacheTags([]);
  }, [setSelectedCacheTags]);

  const clearAllTagCache = useCallback(async () => {
    tagBucketsRef.current = {};
    setCachedTagBuckets({});
    setSelectedCacheTags([]);
    await clearReaderTagCache();
  }, [setCachedTagBuckets, setSelectedCacheTags, tagBucketsRef]);

  return {
    persistBucket,
    toggleSelectedCacheTag,
    clearSelectedCacheTags,
    clearAllTagCache,
  };
}
