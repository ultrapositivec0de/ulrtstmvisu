import React from 'react';
import {
  UserCheck,
  ThumbsUp,
  MessageSquare,
  Edit,
  Edit3,
  UserX,
  Pin,
  PinOff,
  Quote as QuoteIcon,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SteemPost } from '../../../types';
import { useReaderStore } from '../../../store/readerStore';
import { useTranslation } from '../../../hooks/useTranslation';
import { useReaderActionsContext } from '../../../context/readerActionsContextCore';

interface ReaderFeedPostActionsProps {
  post: SteemPost;
  isPinned: boolean;
  isOwn: boolean;
  hasVoted: boolean;
  hasLoadedComments: boolean;
}

export const ReaderFeedPostActions: React.FC<ReaderFeedPostActionsProps> = ({
  post,
  isPinned,
  isOwn,
  hasVoted,
  hasLoadedComments,
}) => {
  const { t } = useTranslation();
  const voteWeight = useReaderStore((s) => s.voteWeight);
  const togglePinPost = useReaderStore((s) => s.togglePinPost);
  const isLoadingComments = useReaderStore((s) => s.loadingComments.has(post.permlink));
  const isCommentingHere = useReaderStore((s) => s.commentingPost?.permlink === post.permlink);
  const setCommentingPost = useReaderStore((s) => s.setCommentingPost);
  const hasResponded = useReaderStore((s) => Boolean(s.respondedReplies[post.permlink]));
  const isWhitelisted = useReaderStore((s) => s.config.whiteList.includes(post.author));
  const setConfig = useReaderStore((s) => s.setConfig);

  const { feedHook, interactionHook, handleLocalVote, handleEdit } = useReaderActionsContext();
  const { fetchComments } = feedHook;
  const { quotePosition, setQuotePosition, fragmentSelectModeFor, toggleFragmentSelectMode } = interactionHook;
  const isFragmentMode = fragmentSelectModeFor === `${post.author}/${post.permlink}`;

  return (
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
          'flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 hover:bg-[var(--bg-card-hover)]/60 rounded-lg transition-all border border-transparent cursor-pointer',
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
          'flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 hover:bg-[var(--bg-card-hover)]/60 rounded-lg transition-all border border-transparent text-[var(--text-muted)] hover:text-cyan-400 cursor-pointer',
          isLoadingComments && 'animate-pulse text-cyan-400',
        )}
        title={t('loadComments')}
      >
        <MessageSquare
          size={18}
          className={cn(hasLoadedComments && 'fill-cyan-400/10 text-cyan-400')}
        />
        <span className="text-sm font-bold">{post.children}</span>
      </button>

      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          if (isCommentingHere && !quotePosition) {
            setCommentingPost(null);
            setQuotePosition(null);
          } else {
            setCommentingPost(post);
            setQuotePosition(null);
          }
        }}
        className={cn(
          'flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] sm:min-h-0 hover:bg-[var(--bg-card-hover)]/60 rounded-lg transition-all border border-transparent cursor-pointer',
          isCommentingHere || hasResponded
            ? 'text-green-400 bg-green-500/10 border-green-500/20'
            : 'text-[var(--text-muted)] hover:text-green-400',
        )}
        title={t('writeComment')}
      >
        <Edit3 size={18} />
        <span className="text-sm font-medium">{t('commentAction')}</span>
        {hasResponded && (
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
          toggleFragmentSelectMode?.(post);
        }}
        className={cn(
          'flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-[36px] sm:min-h-0 hover:bg-[var(--bg-card-hover)]/60 rounded-lg transition-all border border-transparent cursor-pointer',
          isFragmentMode
            ? 'text-[var(--accent-hex)] bg-[var(--accent-hex)]/10 border-[var(--accent-hex)]/30'
            : 'text-[var(--text-muted)] hover:text-[var(--accent-hex)]',
        )}
        title={t('selectFragment')}
        aria-label={t('selectFragment')}
      >
        <QuoteIcon size={16} />
        <span className="text-xs font-medium hidden sm:inline">{t('selectFragment')}</span>
      </button>

      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          togglePinPost(post);
        }}
        className={cn(
          'flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 hover:bg-[var(--bg-card-hover)]/60 rounded-lg transition-all border border-transparent cursor-pointer',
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
        {!isWhitelisted && (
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
  );
};
