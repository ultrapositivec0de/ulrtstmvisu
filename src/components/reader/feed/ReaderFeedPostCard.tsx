import React from 'react';
import {
  RefreshCw,
  MessageSquare,
  Image as ImageIcon,
} from 'lucide-react';
import { m, AnimatePresence } from 'motion/react';
import { cn } from '../../../lib/utils';
import { SteemPost } from '../../../types';
import { PostRenderer } from '../PostRenderer';
import { CommentItem } from '../CommentItem';
import { ReaderFeedInlineReply } from './ReaderFeedInlineReply';
import { ReaderFeedPostHeader } from './ReaderFeedPostHeader';
import { ReaderFeedPostActions } from './ReaderFeedPostActions';
import { useReaderStore } from '../../../store/readerStore';
import { useTranslation } from '../../../hooks/useTranslation';
import { useReaderActionsContext } from '../../../context/readerActionsContextCore';
import { cleanSteemUsername } from '../../../services/steem/profileService';

interface ReaderFeedPostCardProps {
  post: SteemPost;
  variant: 'pinned' | 'feed';
  onAuthorClick?: (username: string) => void;
}

export const ReaderFeedPostCard: React.FC<ReaderFeedPostCardProps> = ({
  post,
  variant,
  onAuthorClick,
}) => {
  const { t } = useTranslation();
  const [showPreview, setShowPreview] = React.useState(false);

  const postKey = `${post.author}/${post.permlink}`;
  const normalizedCommentKey = `${cleanSteemUsername(post.author)}/${post.permlink}`;

  const isPinned = useReaderStore((s) =>
    s.pinnedPosts.some((p) => `${p.author}/${p.permlink}` === postKey),
  );
  const isExpanded = useReaderStore((s) => s.expandedPosts.has(postKey));
  const commentsForPost = useReaderStore(
    (s) => s.postComments[normalizedCommentKey] ?? s.postComments[post.permlink],
  );
  const hasResponded = useReaderStore((s) =>
    Boolean(s.respondedReplies[normalizedCommentKey] || s.respondedReplies[post.permlink]),
  );
  const isLoadingComments = useReaderStore((s) => s.loadingComments.has(post.permlink));
  const loadImagesConfig = useReaderStore((s) => s.config.loadImages !== false);
  const fontWeight = useReaderStore((s) => s.config.fontWeight);
  const contentWidth = useReaderStore((s) => s.config.contentWidth);
  const isImageRevealed = useReaderStore((s) => s.revealedImages.has(post.permlink));
  const revealImage = useReaderStore((s) => s.revealImage);
  const isCommentingHere = useReaderStore((s) => s.commentingPost?.permlink === post.permlink);
  const setSearchTag = useReaderStore((s) => s.setSearchTag);
  const openProfile = useReaderStore((s) => s.openProfile);

  const {
    currentUser,
    currentFontSize,
    feedHook,
    interactionHook,
  } = useReaderActionsContext();
  const { fetchComments } = feedHook;
  const {
    handleMouseUp,
    quotePosition,
    fragmentSelectModeFor,
    selectFragmentFromElement,
    registerSelectablePost,
  } = interactionHook;
  const isFragmentMode = fragmentSelectModeFor === postKey;

  React.useEffect(() => {
    registerSelectablePost?.(post);
  }, [post, registerSelectablePost]);

  const cleanCurrent = cleanSteemUsername(currentUser || '');
  const isOwn = Boolean(cleanCurrent && cleanCurrent === cleanSteemUsername(post.author));
  const hasVoted = Boolean(
    cleanCurrent &&
      (post.active_votes || []).some((v) => cleanSteemUsername(v.voter || '') === cleanCurrent),
  );
  const hasCommented = Boolean(
    (post.children > 0 &&
      commentsForPost?.some((c) => cleanSteemUsername(c.author || '') === cleanCurrent)) ||
      hasResponded,
  );

  return (
    <m.div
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
      <ReaderFeedPostHeader
        post={post}
        isPinned={isPinned}
        isExpanded={isExpanded}
        isOwn={isOwn}
        hasVoted={hasVoted}
        hasCommented={hasCommented}
        onAuthorClick={onAuthorClick}
      />

      <AnimatePresence>
        {isExpanded && (
          <m.div
            key={`${variant}-post-expanded-content-${post.author}-${post.permlink}`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-[var(--border-color)] min-w-0 max-w-full overflow-x-hidden"
          >
            {isFragmentMode && (
              <div className="px-3 py-2 bg-[var(--accent-hex)]/10 border-b border-[var(--accent-hex)]/30 text-xs font-medium text-[var(--accent-hex)] text-center">
                {t('tapParagraphToQuote')}
              </div>
            )}
            <div
              data-selectable-post-key={postKey}
              onClick={
                isFragmentMode
                  ? (e) => {
                      const target = e.target as HTMLElement | null;
                      if (!target) return;
                      const block = target.closest('p, li, blockquote, h1, h2, h3, h4, h5, h6, pre') as HTMLElement | null;
                      if (block) {
                        e.preventDefault();
                        e.stopPropagation();
                        selectFragmentFromElement?.(post, block);
                      }
                    }
                  : undefined
              }
              className={cn(
                'flex justify-center bg-[var(--bg-main)]/40 px-3 sm:px-4 py-5 sm:py-8 min-w-0 max-w-full overflow-x-hidden',
                isFragmentMode &&
                  '[&_p]:cursor-pointer [&_p]:rounded-lg [&_p]:px-2 [&_p]:py-1 [&_p]:border [&_p]:border-dashed [&_p]:border-[var(--accent-hex)]/40 [&_p]:hover:bg-[var(--accent-hex)]/10 [&_blockquote]:cursor-pointer [&_blockquote]:hover:bg-[var(--accent-hex)]/10 [&_li]:cursor-pointer [&_li]:hover:bg-[var(--accent-hex)]/10',
              )}
            >
              <PostRenderer
                body={post.body}
                mode="full"
                permlink={post.permlink}
                loadImages={loadImagesConfig || isImageRevealed}
                fontSize={currentFontSize}
                fontWeight={fontWeight}
                maxWidth={`${contentWidth}px`}
                className="w-full min-w-0 max-w-full flex justify-center"
                onTagClick={(tag) => setSearchTag(tag)}
                onAuthorClick={(username) =>
                  onAuthorClick ? onAuthorClick(username) : openProfile(username)
                }
              />
            </div>

            {!loadImagesConfig && !isImageRevealed && (
              <div className="flex justify-center pb-8">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    revealImage(post.permlink);
                  }}
                  className="flex items-center gap-2 px-4 py-2 surface-card hover:surface-card-hover rounded-xl text-sm text-cyan-400 font-bold transition-all border border-cyan-500/10 shadow-lg cursor-pointer"
                >
                  <ImageIcon size={18} /> {t('showPostPhoto')}
                </button>
              </div>
            )}

            <ReaderFeedPostActions
              post={post}
              isPinned={isPinned}
              isOwn={isOwn}
              hasVoted={hasVoted}
              hasLoadedComments={Boolean(commentsForPost)}
            />

            {isCommentingHere && !quotePosition && (
              <ReaderFeedInlineReply
                post={post}
                showPreview={showPreview}
                setShowPreview={setShowPreview}
              />
            )}

            {post.children > 0 && isExpanded && (
              <div className="p-4 bg-[var(--bg-main)]/30 border-t border-token min-w-0 max-w-full overflow-x-hidden">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-xs font-bold uppercase tracking-widest text-muted-token flex items-center gap-2">
                    <MessageSquare size={18} /> {t('comments')} ({post.children})
                  </h4>
                  {isLoadingComments && (
                    <RefreshCw size={18} className="animate-spin text-cyan-500" />
                  )}
                </div>

                <div className="space-y-4">
                  {commentsForPost?.map((comment) => (
                    <CommentItem
                      key={`${comment.author}/${comment.permlink}`}
                      comment={comment}
                      onSelection={handleMouseUp}
                      fontSize={currentFontSize}
                    />
                  ))}
                  {post.children > 0 &&
                    !commentsForPost &&
                    !isLoadingComments && (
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
          </m.div>
        )}
      </AnimatePresence>
    </m.div>
  );
};
