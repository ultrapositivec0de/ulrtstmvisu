import React from 'react';
import {
  RefreshCw,
  UserCheck,
  ThumbsUp,
  MessageSquare,
  Share2,
  VolumeX,
  ArrowBigUp,
  ChevronUp,
  ChevronDown,
  ChevronsDown,
  Image as ImageIcon,
  Edit,
  Edit3,
  UserX,
  Pin,
  PinOff,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../../lib/utils';
import { ReaderConfig, SteemPost } from '../../../types';
import { PostRenderer } from '../PostRenderer';
import { CommentItem } from '../CommentItem';
import { ReaderFeedInlineReply } from './ReaderFeedInlineReply';
import { useReaderStore } from '../../../store/readerStore';
import { cleanSteemUsername } from '../../../services/steem/profileService';

interface ReaderFeedPostCardProps {
  post: SteemPost;
  variant: 'pinned' | 'feed';
  isPinned: boolean;
  isExpanded: boolean;
  currentUser?: string | null;
  config: ReaderConfig;
  setConfig: React.Dispatch<React.SetStateAction<ReaderConfig>>;
  postComments: Record<string, SteemPost[]>;
  respondedReplies: Record<string, string>;
  revealedImages: Set<string>;
  setRevealedImages: React.Dispatch<React.SetStateAction<Set<string>>>;
  voteWeight: number;
  commentingPost: SteemPost | null;
  setCommentingPost: (post: SteemPost | null) => void;
  commentBody: string;
  setCommentBody: (b: string) => void;
  showPreview: boolean;
  setShowPreview: (val: boolean) => void;
  quotePosition?: { x: number; y: number } | null;
  setQuotePosition?: (pos: { x: number; y: number } | null) => void;
  loadingComments: Set<string>;
  currentFontSize: number;
  mutedUsers: string[];
  togglePost: (post: SteemPost) => void;
  togglePinPost: (post: SteemPost) => void;
  handleMouseUp: (post: SteemPost, e?: React.MouseEvent | MouseEvent) => void;
  handleLocalVote: (author: string, permlink: string, weight: number) => Promise<void>;
  onMuteUser?: (username: string, mute: boolean) => Promise<void>;
  setSearchTag: (tag: string) => void;
  fetchComments: (author: string, permlink: string) => Promise<void>;
  handleEdit: (post: SteemPost) => void;
  handleLocalComment: (
    parentAuthor: string,
    parentPermlink: string,
    body: string,
    editPermlink?: string,
  ) => Promise<void>;
  renderContent: (body: string, permlink?: string) => string;
  onDeleteComment?: (author: string, permlink: string) => Promise<void>;
  onUploadImage?: (file: File) => Promise<string>;
  onAuthorClick?: (username: string) => void;
  t: (key: any) => string;
}

export const ReaderFeedPostCard: React.FC<ReaderFeedPostCardProps> = ({
  post,
  variant,
  isPinned,
  isExpanded,
  currentUser,
  config,
  setConfig,
  postComments,
  respondedReplies,
  revealedImages,
  setRevealedImages,
  voteWeight,
  commentingPost,
  setCommentingPost,
  commentBody,
  setCommentBody,
  showPreview,
  setShowPreview,
  quotePosition,
  setQuotePosition,
  loadingComments,
  currentFontSize,
  mutedUsers,
  togglePost,
  togglePinPost,
  handleMouseUp,
  handleLocalVote,
  onMuteUser,
  setSearchTag,
  fetchComments,
  handleEdit,
  handleLocalComment,
  renderContent,
  onDeleteComment,
  onUploadImage,
  onAuthorClick,
  t,
}) => {
  const postKey = `${post.author}/${post.permlink}`;
  const cleanCurrent = cleanSteemUsername(currentUser || '');
  const isOwn = Boolean(cleanCurrent && cleanCurrent === cleanSteemUsername(post.author));
  const hasVoted = Boolean(
    cleanCurrent &&
      (post.active_votes || []).some((v) => cleanSteemUsername(v.voter || '') === cleanCurrent),
  );
  const normalizedCommentKey = `${cleanSteemUsername(post.author)}/${post.permlink}`;
  const commentsForPost = postComments[normalizedCommentKey] ?? postComments[post.permlink];
  const hasCommented =
    (post.children > 0 &&
      commentsForPost?.some((c) => cleanSteemUsername(c.author || '') === cleanCurrent)) ||
    respondedReplies[normalizedCommentKey] ||
    respondedReplies[post.permlink];

  return (
    <motion.div
      key={`${variant}-${postKey}`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      onMouseUp={(e) => handleMouseUp(post, e)}
      className={cn(
        'bg-[var(--bg-card)] border rounded-xl overflow-hidden shadow-xl transition-all min-w-0 max-w-full',
        variant === 'pinned' ? 'border-amber-500/35' : 'border-[var(--border-color)]',
        isExpanded && 'ring-1 ring-[var(--accent-hex)]/30',
      )}
    >
      <div
        className="group p-3 sm:p-4 cursor-pointer hover:bg-[var(--bg-card-hover)]/60 flex flex-col sm:flex-row sm:items-center justify-between transition-colors items-start gap-2 sm:gap-4 relative"
        onClick={() => togglePost(post)}
      >
        <div className="flex-1 min-w-0 pr-8 sm:pr-0 w-full">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onAuthorClick) onAuthorClick(post.author);
                else useReaderStore.getState().openProfile(post.author);
              }}
              className="text-cyan-400 hover:underline font-medium text-xs sm:text-sm cursor-pointer"
              title={t('profileOpenAuthorTitle')}
            >
              @{post.author}
            </button>
            <span className="text-muted-token text-[10px] sm:text-xs">
              • {new Date(post.created + 'Z').toLocaleDateString()}
            </span>
            {config.whiteList.includes(post.author) && (
              <UserCheck size={16} className="text-green-500" />
            )}
            {isOwn && (
              <span className="surface-card text-[9px] px-1.5 py-0.5 rounded text-muted-token uppercase tracking-wider font-bold">
                You
              </span>
            )}
            {hasVoted && <ThumbsUp size={14} className="text-cyan-400 fill-cyan-400/20" />}
            {hasCommented && <MessageSquare size={14} className="text-green-400 fill-green-400/20" />}

            <div className="flex items-center gap-1 ml-1 sm:ml-2 opacity-100 sm:opacity-75 group-hover:opacity-100 transition-opacity">
              {isOwn && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleEdit(post);
                  }}
                  className="p-1 hover:surface-card-hover text-muted-token hover:text-yellow-400 rounded transition-colors cursor-pointer"
                  title={t('edit')}
                  aria-label={t('edit')}
                >
                  <Edit size={14} />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePinPost(post);
                }}
                className={cn(
                  'p-1 hover:surface-card-hover rounded transition-colors cursor-pointer',
                  isPinned ? 'text-amber-400 hover:text-amber-300' : 'text-muted-token hover:text-amber-400',
                )}
                title={isPinned ? t('unpinPost') : t('pinPost')}
              >
                {isPinned ? <PinOff size={14} /> : <Pin size={14} />}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigator.clipboard.writeText(`https://steemit.com/@${post.author}/${post.permlink}`);
                }}
                className="p-1 hover:surface-card-hover text-muted-token hover:text-cyan-400 rounded transition-colors cursor-pointer"
                title={t('copyLink')}
              >
                <Share2 size={14} />
              </button>
              {onMuteUser && !isOwn && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`Mute @${post.author}?`)) onMuteUser(post.author, true);
                  }}
                  className="p-1 hover:surface-card-hover text-muted-token hover:text-red-400 rounded transition-colors cursor-pointer"
                  title={t('muteUser')}
                >
                  <VolumeX size={14} />
                </button>
              )}
            </div>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[var(--text-main)] line-clamp-2 sm:truncate leading-tight">
            {post.title}
          </h3>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 sm:ml-4 w-full sm:w-auto justify-between sm:justify-end">
          {!isExpanded && (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleLocalVote(post.author, post.permlink, voteWeight);
                }}
                className={cn(
                  'p-1.5 sm:p-2 hover:bg-green-500/10 rounded-lg text-muted-token hover:text-green-500 transition-colors flex items-center gap-1 cursor-pointer',
                  hasVoted && 'text-cyan-400',
                )}
                title={t('quickVote')}
              >
                <ArrowBigUp size={20} />
                <span className="text-[10px] sm:text-xs font-bold">{(voteWeight / 100).toFixed(0)}%</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isExpanded) togglePost(post);
                  fetchComments(post.author, post.permlink);
                }}
                className="flex items-center gap-1 text-muted-token hover:text-cyan-400 px-2 py-1 bg-[var(--bg-main)]/30 hover:surface-sidebar rounded-lg hidden sm:flex transition-all border border-subtle-token hover:border-cyan-500/20 cursor-pointer"
                title={t('loadComments')}
              >
                <MessageSquare size={16} />
                <span className="text-[10px] sm:text-xs font-semibold">{post.children}</span>
              </button>
            </div>
          )}
          <div
            className="flex gap-1 absolute top-2 right-2 sm:static sm:top-auto sm:right-auto"
            onClick={(e) => {
              e.stopPropagation();
              togglePost(post);
            }}
          >
            {isExpanded ? (
              <ChevronUp className="text-muted-token p-1 hover:surface-card rounded" size={28} />
            ) : (
              <ChevronDown className="text-muted-token p-1 hover:surface-card rounded" size={28} />
            )}
            {!isExpanded && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  togglePost(post);
                  setTimeout(() => {
                    const el = document.getElementById(`actions-${post.permlink}`);
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }, 200);
                }}
                title={t('openAndGoToBottom')}
                className="text-muted-token p-1 hover:surface-card rounded flex flex-col justify-center items-center cursor-pointer"
              >
                <ChevronsDown size={20} />
              </button>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            key={`${variant}-post-expanded-content-${post.author}-${post.permlink}`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-[var(--border-color)] min-w-0 max-w-full overflow-x-hidden"
          >
            <div className="flex justify-center bg-[var(--bg-main)]/40 px-3 sm:px-4 py-5 sm:py-8 min-w-0 max-w-full overflow-x-hidden">
              <PostRenderer
                body={post.body}
                mode="full"
                permlink={post.permlink}
                loadImages={config.loadImages !== false || revealedImages.has(post.permlink)}
                fontSize={currentFontSize}
                fontWeight={config.fontWeight}
                maxWidth={`${config.contentWidth}px`}
                className="w-full min-w-0 max-w-full flex justify-center"
                onTagClick={(tag) => setSearchTag(tag)}
                onAuthorClick={(username) =>
                  onAuthorClick
                    ? onAuthorClick(username)
                    : useReaderStore.getState().openProfile(username)
                }
              />
            </div>

            {config.loadImages === false && !revealedImages.has(post.permlink) && (
              <div className="flex justify-center pb-8">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRevealedImages((prev) => new Set(prev).add(post.permlink));
                  }}
                  className="flex items-center gap-2 px-4 py-2 surface-card hover:surface-card-hover rounded-xl text-sm text-cyan-400 font-bold transition-all border border-cyan-500/10 shadow-lg cursor-pointer"
                >
                  <ImageIcon size={18} /> {t('showPostPhoto')}
                </button>
              </div>
            )}

            <div
              id={`actions-${post.permlink}`}
              className="post-actions p-2.5 sm:p-3 bg-[var(--bg-main)]/60 flex flex-wrap items-center gap-2 sm:gap-4 border-t border-[var(--border-color)]"
            >
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  handleLocalVote(post.author, post.permlink, voteWeight);
                }}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 hover:bg-[var(--bg-card-hover)]/60 rounded-lg transition-all border border-transparent cursor-pointer',
                  hasVoted
                    ? 'text-cyan-400 border-cyan-500/30 bg-cyan-500/5'
                    : 'text-[var(--text-muted)] hover:text-cyan-400 hover:border-cyan-500/20',
                )}
              >
                <ThumbsUp size={18} className={cn(hasVoted && 'fill-cyan-400/20')} />
                <span className="text-sm">{post.active_votes.length}</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  fetchComments(post.author, post.permlink);
                }}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 hover:bg-[var(--bg-card-hover)]/60 rounded-lg transition-all border border-transparent text-[var(--text-muted)] hover:text-cyan-400 cursor-pointer',
                  loadingComments.has(post.permlink) && 'animate-pulse text-cyan-400',
                )}
                title={t('loadComments')}
              >
                <MessageSquare
                  size={18}
                  className={cn(commentsForPost && 'fill-cyan-400/10 text-cyan-400')}
                />
                <span className="text-sm font-bold">{post.children}</span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  if (commentingPost?.permlink === post.permlink && !quotePosition) {
                    setCommentingPost(null);
                    setQuotePosition?.(null);
                  } else {
                    setCommentingPost(post);
                    setQuotePosition?.(null);
                  }
                }}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 hover:bg-[var(--bg-card-hover)]/60 rounded-lg transition-all border border-transparent cursor-pointer',
                  commentingPost?.permlink === post.permlink || respondedReplies[post.permlink]
                    ? 'text-green-400 bg-green-500/10 border-green-500/20'
                    : 'text-[var(--text-muted)] hover:text-green-400',
                )}
                title={t('writeComment')}
              >
                <Edit3 size={18} />
                <span className="text-sm font-medium">{t('commentAction')}</span>
                {respondedReplies[post.permlink] && (
                  <span className="hidden sm:inline-block ml-1 px-1.5 py-0.5 bg-green-500/20 text-[8px] font-bold uppercase rounded text-green-400 tracking-tighter">
                    {t('youReplied')}
                  </span>
                )}
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  togglePinPost(post);
                }}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 hover:bg-[var(--bg-card-hover)]/60 rounded-lg transition-all border border-transparent cursor-pointer',
                  isPinned
                    ? 'text-amber-400 bg-amber-500/10 border-amber-500/20'
                    : 'text-[var(--text-muted)] hover:text-amber-400',
                )}
                title={isPinned ? t('unpinPost') : t('pinPost')}
              >
                {isPinned ? <PinOff size={16} /> : <Pin size={16} />}
                <span className="text-xs font-medium hidden sm:inline">
                  {isPinned ? t('unpinPost') : t('pinPost')}
                </span>
              </button>

              {isOwn && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleEdit(post);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 hover:surface-card rounded-lg text-muted-token hover:text-yellow-400 transition-all border border-transparent hover:border-yellow-500/20 cursor-pointer"
                >
                  <Edit size={18} />
                  <span className="text-sm">{t('edit')}</span>
                </button>
              )}

              <div className="flex gap-1 ml-auto">
                {!config.whiteList.includes(post.author) && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((c) => ({
                        ...c,
                        whiteList: Array.from(new Set([...c.whiteList, post.author])),
                      }))
                    }
                    className="p-1.5 hover:surface-card rounded-lg text-muted-token hover:text-green-500 transition-colors cursor-pointer"
                    title={t('addToWhitelist')}
                  >
                    <UserCheck size={18} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setConfig((c) => ({
                      ...c,
                      blackList: Array.from(new Set([...c.blackList, post.author])),
                      whiteList: c.whiteList.filter((u) => u !== post.author),
                    }))
                  }
                  className="p-1.5 hover:surface-card rounded-lg text-muted-token hover:text-red-500 transition-colors cursor-pointer"
                  title={t('addToBlacklist')}
                >
                  <UserX size={18} />
                </button>
              </div>
            </div>

            {commentingPost?.permlink === post.permlink && !quotePosition && (
              <ReaderFeedInlineReply
                post={post}
                commentBody={commentBody}
                setCommentBody={setCommentBody}
                showPreview={showPreview}
                setShowPreview={setShowPreview}
                renderContent={renderContent}
                config={config}
                revealedImages={revealedImages}
                setRevealedImages={setRevealedImages}
                handleLocalComment={handleLocalComment}
                setCommentingPost={setCommentingPost}
                t={t}
              />
            )}

            {post.children > 0 && isExpanded && (
              <div className="p-4 bg-[var(--bg-main)]/30 border-t border-token min-w-0 max-w-full overflow-x-hidden">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-xs font-bold uppercase tracking-widest text-muted-token flex items-center gap-2">
                    <MessageSquare size={18} /> {t('comments')} ({post.children})
                  </h4>
                  {loadingComments.has(post.permlink) && (
                    <RefreshCw size={18} className="animate-spin text-cyan-500" />
                  )}
                </div>

                <div className="space-y-4">
                  {commentsForPost?.map((comment) => (
                    <CommentItem
                      key={`${comment.author}/${comment.permlink}`}
                      comment={comment}
                      currentUser={currentUser}
                      onVote={handleLocalVote}
                      onComment={handleLocalComment}
                      renderContent={renderContent}
                      voteWeight={voteWeight}
                      onDeleteComment={onDeleteComment}
                      onUploadImage={onUploadImage}
                      excludeMuted={config.excludeMuted}
                      mutedUsers={mutedUsers}
                      onSelection={handleMouseUp}
                      t={t}
                      fontSize={currentFontSize}
                    />
                  ))}
                  {post.children > 0 &&
                    !commentsForPost &&
                    !loadingComments.has(post.permlink) && (
                      <button
                        type="button"
                        onClick={() => fetchComments(post.author, post.permlink)}
                        className="text-xs text-cyan-500 hover:underline"
                      >
                        {t('loadCommentsDots')}
                      </button>
                    )}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
