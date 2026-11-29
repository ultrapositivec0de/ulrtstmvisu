import React, { useState, useMemo } from 'react';
import { RefreshCw, ChevronUp, ChevronDown, Pin } from 'lucide-react';
import { cn } from '../../lib/utils';
import { ReaderConfig, SteemPost } from '../../types';
import { useReaderStore } from '../../store/readerStore';
import { ReaderTagCacheBucket } from '../../services/readerCacheDb';
import { FetchProgressState, filterPostsForTag } from '../../hooks/reader/useReaderFeedData';
import { ReaderFeedPostCard } from './feed/ReaderFeedPostCard';
import {
  ReaderFeedCachedTagsBar,
  ReaderFeedEmptyStates,
} from './feed/ReaderFeedStatusAndCacheBanners';

export interface ReaderFeedViewProps {
  posts: SteemPost[];
  loading: boolean;
  loadingMore?: boolean;
  hasMoreFeed?: boolean;
  loadMorePosts?: () => void;
  hasInitiatedFeed: boolean;
  fetchPosts: (customTag?: string, options?: { forceRefresh?: boolean }) => void;
  fetchFavoriteCorePosts?: () => void;
  fetchProgress?: FetchProgressState | null;
  cachedTagBuckets?: Record<string, ReaderTagCacheBucket>;
  selectedCacheTags?: string[];
  onToggleCacheTag?: (tagKey: string) => void;
  onClearSelectedCacheTags?: () => void;
  onClearAllTagCache?: () => void;
  searchTag?: string;
  expandedPosts: Set<string>;
  togglePost: (post: SteemPost) => void;
  currentUser?: string | null;
  postComments: Record<string, SteemPost[]>;
  respondedReplies: Record<string, string>;
  config: ReaderConfig;
  setConfig: React.Dispatch<React.SetStateAction<ReaderConfig>>;
  renderContent: (body: string, permlink?: string) => string;
  handleMouseUp: (post: SteemPost, e?: React.MouseEvent | MouseEvent) => void;
  quotePosition?: { x: number; y: number } | null;
  setQuotePosition?: (pos: { x: number; y: number } | null) => void;
  revealedImages: Set<string>;
  setRevealedImages: React.Dispatch<React.SetStateAction<Set<string>>>;
  handleLocalVote: (author: string, permlink: string, weight: number) => Promise<void>;
  voteWeight: number;
  onMuteUser?: (username: string, mute: boolean) => Promise<void>;
  setSearchTag: (tag: string) => void;
  commentingPost: SteemPost | null;
  setCommentingPost: (post: SteemPost | null) => void;
  commentBody: string;
  setCommentBody: (b: string) => void;
  handleLocalComment: (
    parentAuthor: string,
    parentPermlink: string,
    body: string,
    editPermlink?: string,
  ) => Promise<void>;
  handleEdit: (post: SteemPost) => void;
  fetchComments: (author: string, permlink: string) => Promise<void>;
  loadingComments: Set<string>;
  onDeleteComment?: (author: string, permlink: string) => Promise<void>;
  onUploadImage?: (file: File) => Promise<string>;
  currentFontSize: number;
  currentFontWeight: number;
  mutedUsers: string[];
  t: (key: any) => string;
}

export const ReaderFeedView: React.FC<ReaderFeedViewProps> = React.memo(({
  posts,
  loading,
  loadingMore = false,
  hasMoreFeed = false,
  loadMorePosts,
  hasInitiatedFeed,
  fetchPosts,
  fetchFavoriteCorePosts,
  fetchProgress = null,
  cachedTagBuckets,
  selectedCacheTags = [],
  onToggleCacheTag,
  onClearSelectedCacheTags,
  onClearAllTagCache,
  expandedPosts,
  togglePost,
  currentUser,
  postComments,
  respondedReplies,
  config,
  setConfig,
  renderContent,
  handleMouseUp,
  quotePosition,
  setQuotePosition,
  revealedImages,
  setRevealedImages,
  handleLocalVote,
  voteWeight,
  onMuteUser,
  searchTag,
  setSearchTag,
  commentingPost,
  setCommentingPost,
  commentBody,
  setCommentBody,
  handleLocalComment,
  handleEdit,
  fetchComments,
  loadingComments,
  onDeleteComment,
  onUploadImage,
  currentFontSize,
  mutedUsers,
  t,
}) => {
  const [showPreview, setShowPreview] = useState(false);
  const [showPinnedSection, setShowPinnedSection] = useState(true);

  const pinnedPosts = useReaderStore((s) => s.pinnedPosts);
  const togglePinPost = useReaderStore((s) => s.togglePinPost);

  const pinnedKeys = useMemo(
    () => new Set(pinnedPosts.map((p) => `${p.author}/${p.permlink}`)),
    [pinnedPosts],
  );

  const feedPosts = useMemo(
    () =>
      pinnedKeys.size === 0
        ? posts
        : posts.filter((p) => !pinnedKeys.has(`${p.author}/${p.permlink}`)),
    [posts, pinnedKeys],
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
  const isNoTagAndDisabled = !hasActiveTag && !config.loadFeedWithoutTag && selectedCacheTags.length === 0;

  const renderCard = (post: SteemPost, variant: 'pinned' | 'feed') => {
    const postKey = `${post.author}/${post.permlink}`;
    return (
      <ReaderFeedPostCard
        key={`${variant}-${postKey}`}
        post={post}
        variant={variant}
        isPinned={pinnedKeys.has(postKey)}
        isExpanded={expandedPosts.has(postKey)}
        currentUser={currentUser}
        config={config}
        setConfig={setConfig}
        postComments={postComments}
        respondedReplies={respondedReplies}
        revealedImages={revealedImages}
        setRevealedImages={setRevealedImages}
        voteWeight={voteWeight}
        commentingPost={commentingPost}
        setCommentingPost={setCommentingPost}
        commentBody={commentBody}
        setCommentBody={setCommentBody}
        showPreview={showPreview}
        setShowPreview={setShowPreview}
        quotePosition={quotePosition}
        setQuotePosition={setQuotePosition}
        loadingComments={loadingComments}
        currentFontSize={currentFontSize}
        mutedUsers={mutedUsers}
        togglePost={togglePost}
        togglePinPost={togglePinPost}
        handleMouseUp={handleMouseUp}
        handleLocalVote={handleLocalVote}
        onMuteUser={onMuteUser}
        setSearchTag={setSearchTag}
        fetchComments={fetchComments}
        handleEdit={handleEdit}
        handleLocalComment={handleLocalComment}
        renderContent={renderContent}
        onDeleteComment={onDeleteComment}
        onUploadImage={onUploadImage}
        t={t}
      />
    );
  };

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

      {onToggleCacheTag && onClearSelectedCacheTags && (
        <ReaderFeedCachedTagsBar
          cachedTagEntries={cachedTagEntries}
          selectedCacheTags={selectedCacheTags}
          feedPostsCount={feedPosts.length}
          onToggleCacheTag={onToggleCacheTag}
          onClearSelectedCacheTags={onClearSelectedCacheTags}
          onClearAllTagCache={onClearAllTagCache}
          t={t}
        />
      )}

      <ReaderFeedEmptyStates
        loading={loading}
        fetchProgress={fetchProgress}
        isNoTagAndDisabled={isNoTagAndDisabled}
        postsCount={posts.length}
        hasInitiatedFeed={hasInitiatedFeed}
        config={config}
        fetchFavoriteCorePosts={fetchFavoriteCorePosts}
        setSearchTag={setSearchTag}
        fetchPosts={fetchPosts}
        t={t}
      />

      {feedPosts.map((post) => renderCard(post, 'feed'))}

      {hasMoreFeed && loadMorePosts && posts.length > 0 && selectedCacheTags.length === 0 && (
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
