import React, { useState } from 'react';
import {
  BookOpen,
  FileText,
  MessageSquare,
  Users,
  RefreshCw,
  Repeat2,
  ThumbsUp,
  ExternalLink,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { AuthType, ReaderConfig, SteemPost } from '../../../types';
import { useReaderProfile, ProfileTab } from '../../../hooks/reader/useReaderProfile';
import { useReaderStore } from '../../../store/readerStore';
import { ReaderFeedPostCard } from '../feed/ReaderFeedPostCard';
import { ReaderProfileHeaderCard } from './ReaderProfileHeaderCard';
import { ReaderProfileRewardsBanner } from './ReaderProfileRewardsBanner';
import { ReaderProfileBalancesCard } from './ReaderProfileBalancesCard';
import { ReaderProfileFollowList } from './ReaderProfileFollowList';
import { cleanSteemUsername } from '../../../services/steem/profileService';
import { useModalStore } from '../../../stores/useModalStore';

export interface ReaderProfileViewProps {
  currentUser?: string | null;
  authType?: AuthType | 'VAULT';
  config: ReaderConfig;
  setConfig: React.Dispatch<React.SetStateAction<ReaderConfig>>;
  postComments: Record<string, SteemPost[]>;
  respondedReplies: Record<string, string>;
  revealedImages: Set<string>;
  setRevealedImages: React.Dispatch<React.SetStateAction<Set<string>>>;
  voteWeight: number;
  expandedPosts: Set<string>;
  togglePost: (post: SteemPost) => void;
  commentingPost: SteemPost | null;
  setCommentingPost: (post: SteemPost | null) => void;
  commentBody: string;
  setCommentBody: (b: string) => void;
  loadingComments: Set<string>;
  currentFontSize: number;
  mutedUsers: string[];
  handleMouseUp: (post: SteemPost, e?: React.MouseEvent | MouseEvent) => void;
  handleLocalVote: (author: string, permlink: string, weight: number) => Promise<void>;
  handleLocalComment: (
    parentAuthor: string,
    parentPermlink: string,
    body: string,
    editPermlink?: string,
  ) => Promise<void>;
  handleEdit: (post: SteemPost) => void;
  fetchComments: (author: string, permlink: string) => Promise<void>;
  renderContent: (body: string, permlink?: string) => string;
  onDeleteComment?: (author: string, permlink: string) => Promise<void>;
  onUploadImage?: (file: File) => Promise<string>;
  onMuteUser?: (username: string, mute?: boolean) => Promise<void>;
  onFollowUser?: (username: string, follow?: boolean) => Promise<void>;
  onClaimRewards?: (rewardSteem: string, rewardSbd: string, rewardVests: string) => Promise<void>;
  onOpenVaultManager?: () => void;
  setSearchTag: (tag: string) => void;
  t: (key: any) => string;
}

export const ReaderProfileView: React.FC<ReaderProfileViewProps> = React.memo(({
  currentUser,
  authType,
  config,
  setConfig,
  postComments,
  respondedReplies,
  revealedImages,
  setRevealedImages,
  voteWeight,
  expandedPosts,
  togglePost,
  commentingPost,
  setCommentingPost,
  commentBody,
  setCommentBody,
  loadingComments,
  currentFontSize,
  mutedUsers,
  handleMouseUp,
  handleLocalVote,
  handleLocalComment,
  handleEdit,
  fetchComments,
  renderContent,
  onDeleteComment,
  onUploadImage,
  onMuteUser,
  onFollowUser,
  onClaimRewards,
  onOpenVaultManager,
  setSearchTag,
  t,
}) => {
  const [showPreview, setShowPreview] = useState(false);

  const profileTargetUser = useReaderStore((s) => s.profileTargetUser);
  const setProfileTargetUser = useReaderStore((s) => s.setProfileTargetUser);
  const openProfile = useReaderStore((s) => s.openProfile);
  const pinnedPosts = useReaderStore((s) => s.pinnedPosts);
  const togglePinPost = useReaderStore((s) => s.togglePinPost);

  const {
    effectiveUsername,
    activeTab,
    setActiveTab,
    followSubTab,
    setFollowSubTab,
    profile,
    loadingProfile,
    profileError,
    isFollowing,
    isMuted,
    setIsMuted,
    followActionLoading,
    claimingRewards,
    claimError,
    claimSuccess,
    blogPosts,
    blogLoading,
    blogHasMore,
    loadMoreBlog,
    authorPosts,
    postsLoading,
    postsHasMore,
    loadMorePosts,
    comments,
    commentsLoading,
    commentsHasMore,
    loadMoreComments,
    followers,
    followersLoading,
    followersHasMore,
    loadMoreFollowers,
    following,
    followingLoading,
    followingHasMore,
    loadMoreFollowing,
    loadProfileNow,
    refreshProfile,
    handleToggleFollow,
    handleClaimRewards,
  } = useReaderProfile({
    targetUsername: profileTargetUser,
    currentUser,
    authType,
    autoLoadOnTab: config.autoLoadProfileOnTab !== false,
    onFollowUser,
    onClaimRewards,
  });

  const handleToggleMuteProfile = async () => {
    if (!profile || !onMuteUser) return;
    const nextMuted = !isMuted;
    await onMuteUser(profile.username, nextMuted);
    setIsMuted(nextMuted);
  };

  const tabs: { id: ProfileTab; label: string; icon: React.ReactNode }[] = [
    { id: 'blog', label: t('profileTabBlog'), icon: <BookOpen size={15} /> },
    { id: 'posts', label: t('profileTabPosts'), icon: <FileText size={15} /> },
    { id: 'comments', label: t('profileTabComments'), icon: <MessageSquare size={15} /> },
    { id: 'follows', label: t('profileTabFollows'), icon: <Users size={15} /> },
  ];

  const renderPostList = (
    list: SteemPost[],
    isLoading: boolean,
    hasMore: boolean,
    onLoadMore: () => void,
    isBlogTab: boolean,
  ) => {
    if (isLoading && list.length === 0) {
      return (
        <div className="py-12 flex justify-center text-cyan-400">
          <RefreshCw size={24} className="animate-spin" />
        </div>
      );
    }

    if (list.length === 0) {
      return (
        <div className="p-8 text-center bg-[var(--bg-card)] border border-token rounded-2xl text-muted-token text-sm">
          {t('profileNoPosts')}
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {list.map((post) => {
          const postKey = `${post.author}/${post.permlink}`;
          const isRepost =
            isBlogTab &&
            cleanSteemUsername(post.author) !== cleanSteemUsername(effectiveUsername);

          return (
            <div key={`profile-${activeTab}-${postKey}`} className="space-y-1.5">
              {isRepost && (
                <div className="flex items-center gap-1.5 px-2 text-[11px] font-medium text-muted-token">
                  <Repeat2 size={13} className="text-emerald-400" />
                  <span>
                    {t('profileRebloggedBy')} @{effectiveUsername}
                  </span>
                </div>
              )}
              <ReaderFeedPostCard
                post={post}
                variant="feed"
                isPinned={pinnedPosts.some((p) => `${p.author}/${p.permlink}` === postKey)}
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
                onAuthorClick={(author) => openProfile(author)}
                t={t}
              />
            </div>
          );
        })}

        {hasMore && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={onLoadMore}
              className="px-5 py-2 surface-card hover:surface-card-hover border border-token rounded-xl text-xs font-bold text-cyan-400 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={cn(isLoading && 'animate-spin')} />
              <span>{isLoading ? t('profileLoading') : t('readerLoadMorePosts')}</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderCommentsList = () => {
    if (commentsLoading && comments.length === 0) {
      return (
        <div className="py-12 flex justify-center text-cyan-400">
          <RefreshCw size={24} className="animate-spin" />
        </div>
      );
    }

    if (comments.length === 0) {
      return (
        <div className="p-8 text-center bg-[var(--bg-card)] border border-token rounded-2xl text-muted-token text-sm">
          {t('profileNoComments')}
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {comments.map((comment) => {
          const hasVoted = (comment.active_votes || []).some((v) => v.voter === currentUser);
          return (
            <div
              key={`profile-comment-${comment.author}-${comment.permlink}`}
              className="bg-[var(--bg-card)] border border-token rounded-2xl p-4 space-y-2.5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-token">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>{t('profileReplyToLabel')}</span>
                  {comment.parent_author && (
                    <button
                      type="button"
                      onClick={() => openProfile(comment.parent_author)}
                      className="text-cyan-400 font-bold hover:underline cursor-pointer"
                    >
                      @{comment.parent_author}
                    </button>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{new Date(comment.created + 'Z').toLocaleString()}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleLocalVote(comment.author, comment.permlink, voteWeight)}
                    className={cn(
                      'inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-subtle-token transition-colors cursor-pointer tabular-nums',
                      hasVoted
                        ? 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30'
                        : 'text-muted-token hover:text-cyan-400',
                    )}
                  >
                    <ThumbsUp size={13} />
                    <span>{comment.active_votes?.length || 0}</span>
                  </button>
                  <a
                    href={`https://steemit.com${comment.url || `/@${comment.author}/${comment.permlink}`}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1 text-muted-token hover:text-cyan-400 transition-colors"
                    title="Steemit"
                  >
                    <ExternalLink size={14} />
                  </a>
                </div>
              </div>

              <div
                className="markdown-body text-sm text-secondary leading-relaxed overflow-x-hidden"
                dangerouslySetInnerHTML={{
                  __html: renderContent(comment.body, comment.permlink),
                }}
              />
            </div>
          );
        })}

        {commentsHasMore && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              disabled={commentsLoading}
              onClick={loadMoreComments}
              className="px-5 py-2 surface-card hover:surface-card-hover border border-token rounded-xl text-xs font-bold text-cyan-400 flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={cn(commentsLoading && 'animate-spin')} />
              <span>{commentsLoading ? t('profileLoading') : t('readerLoadMorePosts')}</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div key="reader-view-profile" className="space-y-5 min-w-0 max-w-full">
      <ReaderProfileHeaderCard
        profile={profile}
        targetUsername={effectiveUsername}
        currentUser={currentUser}
        loading={loadingProfile}
        error={profileError}
        isFollowing={isFollowing}
        isMuted={isMuted}
        followActionLoading={followActionLoading}
        onSelectUsername={(nextUser) => {
          setProfileTargetUser(nextUser);
          void loadProfileNow(nextUser);
        }}
        autoLoadProfileOnTab={config.autoLoadProfileOnTab !== false}
        onLoadProfileNow={() => void loadProfileNow()}
        onOpenAccountModal={onOpenVaultManager}
        onRefresh={() => void refreshProfile()}
        onToggleFollow={onFollowUser ? handleToggleFollow : undefined}
        onToggleMute={onMuteUser ? handleToggleMuteProfile : undefined}
        onOpenFollowsTab={(sub) => {
          setFollowSubTab(sub);
          setActiveTab('follows');
        }}
        t={t}
      />

      {profile && (
        <ReaderProfileBalancesCard
          profile={profile}
          onOpenHiddenWallet={() =>
            useModalStore.getState().setActiveModal('hiddenWallet', {
              targetAccount: cleanSteemUsername(profile.username),
            })
          }
          t={t}
        />
      )}

      {profile && (
        <ReaderProfileRewardsBanner
          profile={profile}
          currentUser={currentUser}
          claiming={claimingRewards}
          claimError={claimError}
          claimSuccess={claimSuccess}
          onClaimRewards={handleClaimRewards}
          t={t}
        />
      )}

      {profile && (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1 border-b border-token">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border transition-colors shrink-0 whitespace-nowrap cursor-pointer',
                    active
                      ? 'bg-[rgb(var(--accent-color)/0.16)] border-[rgb(var(--accent-color)/0.5)] text-cyan-400 shadow-sm'
                      : 'bg-[var(--bg-card)]/50 border-token text-muted-token hover:text-primary',
                  )}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === 'blog' &&
            renderPostList(blogPosts, blogLoading, blogHasMore, loadMoreBlog, true)}

          {activeTab === 'posts' &&
            renderPostList(authorPosts, postsLoading, postsHasMore, loadMorePosts, false)}

          {activeTab === 'comments' && renderCommentsList()}

          {activeTab === 'follows' && (
            <ReaderProfileFollowList
              subTab={followSubTab}
              onChangeSubTab={setFollowSubTab}
              followersCount={profile.followersCount}
              followingCount={profile.followingCount}
              followers={followers}
              following={following}
              followersLoading={followersLoading}
              followingLoading={followingLoading}
              followersHasMore={followersHasMore}
              followingHasMore={followingHasMore}
              onLoadMoreFollowers={loadMoreFollowers}
              onLoadMoreFollowing={loadMoreFollowing}
              onSelectUsername={(user) => openProfile(user)}
              t={t}
            />
          )}
        </div>
      )}
    </div>
  );
});

ReaderProfileView.displayName = 'ReaderProfileView';
