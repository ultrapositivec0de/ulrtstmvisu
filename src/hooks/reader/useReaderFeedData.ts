import { useState, useCallback, useRef, useMemo } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { SteemPost, ReaderConfig } from '../../types';
import { callWithFallback } from '../../lib/steem';
import { useReaderStore } from '../../store/readerStore';
import {
  ReaderTagCacheBucket,
  normalizeCacheTagKey,
  getTagBucketsSnapshotMap,
} from '../../services/readerCacheDb';
import {
  makePostKey,
  patchPostAcrossCaches,
  setChildrenExactUpdater,
} from '../../services/reader/postCachePatcher';
import {
  type FetchProgressState,
  SESSION_CACHE_TTL_MS,
  filterPostsForTag,
  hydrateActivePostsFromMap,
  mergePostsFromTagKeys,
  parseTagsInput,
} from './readerFeedUtils';
import { fetchTagBatchesFromRpc } from './readerTagBatchFetcher';
import { useReaderFeedCacheSync } from './useReaderFeedCacheSync';

export type { FetchProgressState } from './readerFeedUtils';
export {
  filterPostsForTag,
  getPostNormalizedTags,
  parseTagsInput,
  postMatchesTag,
} from './readerFeedUtils';

interface UseReaderFeedDataProps {
  config: ReaderConfig;
  setConfig: Dispatch<SetStateAction<ReaderConfig>>;
  mutedUsers: string[];
  setShowQuickPanel?: (show: boolean) => void;
}

export function useReaderFeedData({
  config,
  setConfig,
  mutedUsers,
  setShowQuickPanel,
}: UseReaderFeedDataProps) {
  const initialCacheRef = useRef<{
    map: Record<string, ReaderTagCacheBucket>;
    hydrated: ReturnType<typeof hydrateActivePostsFromMap>;
  } | null>(null);
  if (!initialCacheRef.current) {
    const map = getTagBucketsSnapshotMap();
    initialCacheRef.current = {
      map,
      hydrated: hydrateActivePostsFromMap(map, config, mutedUsers),
    };
  }

  const [posts, setPosts] = useState<SteemPost[]>(() => initialCacheRef.current!.hydrated.posts);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMoreFeed, setHasMoreFeed] = useState<boolean>(
    () => initialCacheRef.current!.hydrated.hasMore,
  );
  const [fetchProgress, setFetchProgress] = useState<FetchProgressState | null>(null);
  const expandedPosts = useReaderStore((s) => s.expandedPosts);
  const setExpandedPosts = useReaderStore((s) => s.setExpandedPosts);
  const postComments = useReaderStore((s) => s.postComments);
  const setPostComments = useReaderStore((s) => s.setPostComments);
  const loadingComments = useReaderStore((s) => s.loadingComments);
  const setLoadingComments = useReaderStore((s) => s.setLoadingComments);
  const searchTag = useReaderStore((s) => s.searchTag);
  const setSearchTag = useReaderStore((s) => s.setSearchTag);
  const commentingPost = useReaderStore((s) => s.commentingPost);
  const setCommentingPost = useReaderStore((s) => s.setCommentingPost);
  const commentBody = useReaderStore((s) => s.commentBody);
  const setCommentBody = useReaderStore((s) => s.setCommentBody);
  const [hasInitiatedFeed, setHasInitiatedFeed] = useState<boolean>(
    () => initialCacheRef.current!.hydrated.hasInitiated,
  );

  const [cachedTagBuckets, setCachedTagBuckets] = useState<Record<string, ReaderTagCacheBucket>>(
    () => initialCacheRef.current!.map,
  );
  const [selectedCacheTags, setSelectedCacheTags] = useState<string[]>([]);

  const tagBucketsRef = useRef<Record<string, ReaderTagCacheBucket>>(initialCacheRef.current.map);
  const activeTagsRef = useRef<string[]>(initialCacheRef.current.hydrated.activeKeys);
  const fetchRequestIdRef = useRef(0);

  const {
    persistBucket,
    toggleSelectedCacheTag,
    clearSelectedCacheTags,
    clearAllTagCache,
  } = useReaderFeedCacheSync({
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
  });

  const fetchComments = async (author: string, permlink: string) => {
    const commentKey = makePostKey(author, permlink);
    setLoadingComments((prev) => new Set(prev).add(permlink));
    try {
      const result: SteemPost[] = await callWithFallback(
        'condenser_api.get_content_replies',
        [author, permlink],
        (config.rpcTimeoutSec || 30) * 1000,
        { preferActiveNode: true },
      );
      const filtered = result.filter((c) => {
        if (config.onlyWhitelist) {
          if (!config.whiteList.includes(c.author)) return false;
        } else if (config.blackList.includes(c.author)) {
          return false;
        }
        return !(config.excludeMuted && mutedUsers.includes(c.author));
      });
      setPostComments((prev) => ({ ...prev, [commentKey]: filtered }));

      if (Array.isArray(result)) {
        patchPostAcrossCaches({
          author,
          permlink,
          updater: setChildrenExactUpdater(result.length),
          source: 'fetch-comments-reconcile',
          setPosts,
        });
      }
    } catch (err) {
      console.error('Failed to fetch comments:', err);
    } finally {
      setLoadingComments((prev) => {
        const next = new Set(prev);
        next.delete(permlink);
        return next;
      });
    }
  };

  const fetchTagBatches = useCallback(
    (
      tag: string,
      targetValidAdd: number,
      maxBatches: number,
      requestId: number,
      currentConfig: ReaderConfig,
      currentMuted: string[],
      resetCursor: boolean,
    ) =>
      fetchTagBatchesFromRpc({
        tag,
        targetValidAdd,
        maxBatches,
        requestId,
        currentConfig,
        currentMuted,
        resetCursor,
        tagBucketsMap: tagBucketsRef.current,
        fetchRequestIdRef,
        persistBucket,
      }),
    [persistBucket],
  );

  const fetchPosts = useCallback(
    async (customTag?: string, options?: { forceRefresh?: boolean }) => {
      const requestId = ++fetchRequestIdRef.current;
      const forceRefresh = Boolean(options?.forceRefresh);
      const rawTag = customTag !== undefined ? customTag : searchTag;
      const activeTags = parseTagsInput(rawTag);

      if (customTag !== undefined) setSearchTag(activeTags.join(' '));
      if (activeTags.join(' ') !== (config.tags || []).join(' ')) {
        setConfig((c) => ({ ...c, tags: activeTags }));
      }
      if (setShowQuickPanel) setShowQuickPanel(false);
      setSelectedCacheTags([]);

      if (activeTags.length === 0 && !config.loadFeedWithoutTag) {
        activeTagsRef.current = [];
        setHasMoreFeed(false);
        setPosts([]);
        setLoading(false);
        setFetchProgress(null);
        setHasInitiatedFeed(true);
        return;
      }

      const tagsToFetch = activeTags.length > 0 ? activeTags : ['__all__'];
      const normalizedKeys = tagsToFetch.map(normalizeCacheTagKey);
      activeTagsRef.current = normalizedKeys;
      setHasMoreFeed(false);
      setHasInitiatedFeed(true);
      setLoading(true);
      setFetchProgress(null);

      try {
        const isMulti = tagsToFetch.length > 1;
        const maxBatchesPerTag = isMulti ? 3 : 6;
        const targetPerTag = isMulti ? 15 : 25;

        const accumulated: SteemPost[] = [];
        const seenKeys = new Set<string>();

        const appendBucketToFeed = (bucket: ReaderTagCacheBucket | null, key: string) => {
          if (!bucket || bucket.posts.length === 0) return;
          const filteredForTag = filterPostsForTag(bucket.posts, key, config, mutedUsers);
          let appendedCount = 0;
          for (const post of filteredForTag) {
            const pKey = `${post.author}/${post.permlink}`;
            if (!seenKeys.has(pKey)) {
              seenKeys.add(pKey);
              accumulated.push(post);
              appendedCount++;
            }
          }
          if (appendedCount > 0 || accumulated.length === 0) {
            setPosts([...accumulated]);
          }
        };

        for (let i = 0; i < normalizedKeys.length; i++) {
          if (fetchRequestIdRef.current !== requestId) return;
          const key = normalizedKeys[i];
          const existingBucket = tagBucketsRef.current[key];
          const isCacheValid =
            !forceRefresh &&
            existingBucket &&
            existingBucket.posts.length > 0 &&
            existingBucket.daysLimit >= config.daysLimit &&
            Date.now() - existingBucket.fetchedAt < SESSION_CACHE_TTL_MS;

          if (isCacheValid && existingBucket) {
            appendBucketToFeed(existingBucket, key);
            continue;
          }

          setFetchProgress({
            currentTag: key === '__all__' ? '' : key,
            completed: i,
            total: normalizedKeys.length,
          });

          try {
            const fetchedBucket = await fetchTagBatches(
              key,
              targetPerTag,
              maxBatchesPerTag,
              requestId,
              config,
              mutedUsers,
              forceRefresh || Boolean(existingBucket && config.daysLimit > existingBucket.daysLimit),
            );
            if (fetchRequestIdRef.current !== requestId) return;
            appendBucketToFeed(fetchedBucket, key);
          } catch (tagErr) {
            console.error(`Failed to fetch posts for tag "${key}":`, tagErr);
          }
        }

        if (fetchRequestIdRef.current === requestId) {
          if (accumulated.length === 0) setPosts([]);
          setHasMoreFeed(normalizedKeys.some((k) => !tagBucketsRef.current[k]?.cursor?.exhausted));
        }
      } catch (err) {
        console.error('Failed to fetch posts:', err);
      } finally {
        if (fetchRequestIdRef.current === requestId) {
          setLoading(false);
          setFetchProgress(null);
        }
      }
    },
    [config, searchTag, mutedUsers, setConfig, setSearchTag, setShowQuickPanel, fetchTagBatches],
  );

  const loadMorePosts = useCallback(async () => {
    const activeKeys = activeTagsRef.current;
    if (loading || loadingMore || !hasMoreFeed || activeKeys.length === 0) return;

    const requestId = fetchRequestIdRef.current;
    setLoadingMore(true);

    try {
      const isMulti = activeKeys.length > 1;
      const maxBatches = isMulti ? 2 : 4;
      const targetValid = isMulti ? 10 : 20;

      for (const key of activeKeys) {
        if (fetchRequestIdRef.current !== requestId) return;
        if (tagBucketsRef.current[key]?.cursor?.exhausted) continue;
        try {
          await fetchTagBatches(key, targetValid, maxBatches, requestId, config, mutedUsers, false);
          if (fetchRequestIdRef.current !== requestId) return;
          setPosts(mergePostsFromTagKeys(activeKeys, tagBucketsRef.current, config, mutedUsers).posts);
        } catch (tagErr) {
          console.error(`Failed to load more posts for tag "${key}":`, tagErr);
        }
      }

      if (fetchRequestIdRef.current === requestId) {
        setHasMoreFeed(activeKeys.some((k) => !tagBucketsRef.current[k]?.cursor?.exhausted));
      }
    } finally {
      if (fetchRequestIdRef.current === requestId) setLoadingMore(false);
    }
  }, [loading, loadingMore, hasMoreFeed, config, mutedUsers, fetchTagBatches]);

  const fetchFavoriteCorePosts = useCallback(() => {
    const favs = parseTagsInput((config.favoriteTags || []).join(' '));
    if (favs.length === 0) return;
    const combined = favs.join(' ');
    setSearchTag(combined);
    fetchPosts(combined);
  }, [config.favoriteTags, fetchPosts, setSearchTag]);

  const handleSearch = useCallback(() => {
    fetchPosts(searchTag, { forceRefresh: false });
  }, [fetchPosts, searchTag]);

  const resetActiveFeedTag = useCallback(() => {
    fetchRequestIdRef.current++;
    activeTagsRef.current = [];
    setSearchTag('');
    setSelectedCacheTags([]);
    setConfig((c) => ({ ...c, tags: [] }));
    setPosts([]);
    setHasMoreFeed(false);
    setLoading(false);
    setFetchProgress(null);
    setHasInitiatedFeed(false);
  }, [setConfig, setSearchTag]);

  const refilterExistingFeed = useCallback(
    (nextConfig: ReaderConfig, nextMuted: string[] = mutedUsers) => {
      const activeKeys = activeTagsRef.current;
      if (activeKeys.length > 0) {
        const merged = mergePostsFromTagKeys(activeKeys, tagBucketsRef.current, nextConfig, nextMuted);
        if (merged.hasBuckets) {
          setPosts(merged.posts);
          return;
        }
      }
      setPosts((prev) => filterPostsForTag(prev, '__all__', nextConfig, nextMuted));
    },
    [mutedUsers],
  );

  const displayedPosts = useMemo(() => {
    if (selectedCacheTags.length === 0) return posts;
    return mergePostsFromTagKeys(selectedCacheTags, cachedTagBuckets, config, mutedUsers).posts;
  }, [selectedCacheTags, cachedTagBuckets, posts, config, mutedUsers]);

  const togglePost = (post: SteemPost) => {
    const id = `${post.author}/${post.permlink}`;
    if (!expandedPosts.has(id) && post.children > 0 && config.autoLoadComments) {
      fetchComments(post.author, post.permlink);
    }
    setExpandedPosts((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return {
    posts,
    displayedPosts,
    setPosts,
    loading,
    setLoading,
    loadingMore,
    hasMoreFeed,
    fetchProgress,
    expandedPosts,
    setExpandedPosts,
    postComments,
    setPostComments,
    loadingComments,
    searchTag,
    setSearchTag,
    hasInitiatedFeed,
    commentingPost,
    setCommentingPost,
    commentBody,
    setCommentBody,
    cachedTagBuckets,
    selectedCacheTags,
    toggleSelectedCacheTag,
    clearSelectedCacheTags,
    clearAllTagCache,
    fetchPosts,
    loadMorePosts,
    fetchFavoriteCorePosts,
    fetchComments,
    togglePost,
    handleSearch,
    resetActiveFeedTag,
    refilterExistingFeed,
  };
}
