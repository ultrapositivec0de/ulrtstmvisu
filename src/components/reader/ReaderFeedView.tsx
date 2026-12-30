import React, { useState, useMemo } from 'react';
import { RefreshCw, ChevronUp, ChevronDown, Pin } from 'lucide-react';
import { cn } from '../../lib/utils';
import { SteemPost } from '../../types';
import { useReaderStore } from '../../store/readerStore';
import { useTranslation } from '../../hooks/useTranslation';
import { useReaderActionsContext } from '../../context/readerActionsContextCore';
import { ReaderTagCacheBucket } from '../../services/readerCacheDb';
import { filterPostsForTag } from '../../hooks/reader/useReaderFeedData';
import { ReaderFeedPostCard } from './feed/ReaderFeedPostCard';
import {
  ReaderFeedCachedTagsBar,
  ReaderFeedEmptyStates,
} from './feed/ReaderFeedStatusAndCacheBanners';

export const ReaderFeedView: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const [showPinnedSection, setShowPinnedSection] = useState(true);

  const pinnedPosts = useReaderStore((s) => s.pinnedPosts);
  const config = useReaderStore((s) => s.config);
  const searchTag = useReaderStore((s) => s.searchTag);

  const { feedHook, mutedUsers } = useReaderActionsContext();
  const {
    displayedPosts,
    loadingMore,
    hasMoreFeed,
    loadMorePosts,
    cachedTagBuckets,
    selectedCacheTags,
  } = feedHook;

  const pinnedKeys = useMemo(
    () => new Set(pinnedPosts.map((p) => `${p.author}/${p.permlink}`)),
    [pinnedPosts],
  );

  const feedPosts = useMemo(
    () =>
      pinnedKeys.size === 0
        ? displayedPosts
        : displayedPosts.filter((p) => !pinnedKeys.has(`${p.author}/${p.permlink}`)),
    [displayedPosts, pinnedKeys],
  );

  const cachedTagEntries = useMemo(() => {
    const entries = Object.values(cachedTagBuckets || {}) as ReaderTagCacheBucket[];
    return entries
      .map((bucket) => {
        const filtered = filterPostsForTag(bucket.posts, bucket.tag, config, mutedUsers).filter(
          (p) => !pinnedKeys.has(`${p.author}/${p.permlink}`),
        );
        return {
          tag: bucket.tag,
          count: filtered.length,
          fetchedAt: bucket.fetchedAt,
        };
      })
      .filter((entry) => entry.count > 0 || selectedCacheTags.includes(entry.tag))
      .sort((a, b) => {
        if (a.tag === '__all__') return 1;
        if (b.tag === '__all__') return -1;
        return b.fetchedAt - a.fetchedAt;
      });
  }, [cachedTagBuckets, config, mutedUsers, pinnedKeys, selectedCacheTags]);

  const hasActiveTag = Boolean(
    (searchTag || (config.tags && config.tags.length > 0 ? config.tags.join(' ') : '')).trim(),
  );
  const isNoTagAndDisabled =
    !hasActiveTag && !config.loadFeedWithoutTag && selectedCacheTags.length === 0;

  const renderCard = (post: SteemPost, variant: 'pinned' | 'feed') => (
    <ReaderFeedPostCard
      key={`${variant}-${post.author}/${post.permlink}`}
      post={post}
      variant={variant}
    />
  );

  return (
    <div key="reader-view-feed" className="space-y-6 min-w-0 max-w-full">
      {pinnedPosts.length > 0 && (
        <div className="bg-amber-950/15 border border-amber-500/25 rounded-2xl p-3 sm:p-4 space-y-3">
          <button
            type="button"
            onClick={() => setShowPinnedSection((v) => !v)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Pin size={16} className="text-amber-400" />
              <span className="text-xs sm:text-sm font-bold text-amber-300">
                {t('pinnedPostsTitle')} ({pinnedPosts.length})
              </span>
            </div>
            {showPinnedSection ? (
              <ChevronUp size={18} className="text-amber-400" />
            ) : (
              <ChevronDown size={18} className="text-amber-400" />
            )}
          </button>

          {showPinnedSection && (
            <div className="space-y-4 pt-1">
              {pinnedPosts.map((post) => renderCard(post, 'pinned'))}
            </div>
          )}
        </div>
      )}

      <ReaderFeedCachedTagsBar
        cachedTagEntries={cachedTagEntries}
        feedPostsCount={feedPosts.length}
      />

      <ReaderFeedEmptyStates isNoTagAndDisabled={isNoTagAndDisabled} />

      {feedPosts.map((post) => renderCard(post, 'feed'))}

      {hasMoreFeed && displayedPosts.length > 0 && selectedCacheTags.length === 0 && (
        <div className="flex justify-center pt-2 pb-4">
          <button
            type="button"
            onClick={loadMorePosts}
            disabled={loadingMore}
            className="px-6 py-2.5 surface-card hover:surface-card-hover disabled:opacity-60 text-cyan-400 border border-token hover:border-cyan-500/40 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <RefreshCw size={16} className={cn(loadingMore && 'animate-spin')} />
            <span>{loadingMore ? t('fetchingPosts') : t('readerLoadMorePosts')}</span>
          </button>
        </div>
      )}
    </div>
  );
});

ReaderFeedView.displayName = 'ReaderFeedView';
