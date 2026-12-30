import React from 'react';
import {
  UserCheck,
  ThumbsUp,
  MessageSquare,
  Share2,
  VolumeX,
  ArrowBigUp,
  ChevronUp,
  ChevronDown,
  ChevronsDown,
  Edit,
  Pin,
  PinOff,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SteemPost } from '../../../types';
import { useReaderStore } from '../../../store/readerStore';
import { useTranslation } from '../../../hooks/useTranslation';
import { useReaderActionsContext } from '../../../context/readerActionsContextCore';
import { useFeedbackStore } from '../../../store/feedbackStore';

interface ReaderFeedPostHeaderProps {
  post: SteemPost;
  isPinned: boolean;
  isExpanded: boolean;
  isOwn: boolean;
  hasVoted: boolean;
  hasCommented: boolean;
  onAuthorClick?: (username: string) => void;
}

export const ReaderFeedPostHeader: React.FC<ReaderFeedPostHeaderProps> = ({
  post,
  isPinned,
  isExpanded,
  isOwn,
  hasVoted,
  hasCommented,
  onAuthorClick,
}) => {
  const { t } = useTranslation();
  const isWhitelisted = useReaderStore((s) => s.config.whiteList.includes(post.author));
  const voteWeight = useReaderStore((s) => s.voteWeight);
  const togglePinPost = useReaderStore((s) => s.togglePinPost);
  const openProfile = useReaderStore((s) => s.openProfile);

  const { feedHook, handleEdit, onMuteUser, handleLocalVote } = useReaderActionsContext();
  const { togglePost, fetchComments } = feedHook;

  return (
    <div
      className="group p-3 sm:p-4 hover:bg-[var(--bg-card-hover)]/60 flex flex-col sm:flex-row sm:items-center justify-between transition-colors items-start gap-2 sm:gap-4 relative"
    >
      <div className="flex-1 min-w-0 pr-10 sm:pr-0 w-full">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onAuthorClick) onAuthorClick(post.author);
              else openProfile(post.author);
            }}
            className="text-cyan-400 hover:underline font-medium text-xs sm:text-sm cursor-pointer min-h-[32px] sm:min-h-0 inline-flex items-center"
            title={t('profileOpenAuthorTitle')}
          >
            @{post.author}
          </button>
          <span className="text-muted-token text-[10px] sm:text-xs">
            • {new Date(post.created + 'Z').toLocaleDateString()}
          </span>
          {isWhitelisted && <UserCheck size={16} className="text-green-500" />}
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
                className="p-1.5 sm:p-1 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center hover:surface-card-hover text-muted-token hover:text-yellow-400 rounded transition-colors cursor-pointer"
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
                'p-1.5 sm:p-1 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center hover:surface-card-hover rounded transition-colors cursor-pointer',
                isPinned ? 'text-amber-400 hover:text-amber-300' : 'text-muted-token hover:text-amber-400',
              )}
              title={isPinned ? t('unpinPost') : t('pinPost')}
              aria-label={isPinned ? t('unpinPost') : t('pinPost')}
              aria-pressed={isPinned}
            >
              {isPinned ? <PinOff size={14} /> : <Pin size={14} />}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigator.clipboard.writeText(`https://steemit.com/@${post.author}/${post.permlink}`);
              }}
              className="p-1.5 sm:p-1 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center hover:surface-card-hover text-muted-token hover:text-cyan-400 rounded transition-colors cursor-pointer"
              title={t('copyLink')}
              aria-label={t('copyLink')}
            >
              <Share2 size={14} />
            </button>
            {onMuteUser && !isOwn && (
              <button
                type="button"
                onClick={async (e) => {
                  e.stopPropagation();
                  const confirmed = await useFeedbackStore
                    .getState()
                    .confirmDialog(t('muteUserConfirm').replace('{author}', post.author), t('muteUser'));
                  if (confirmed) onMuteUser(post.author, true);
                }}
                className="p-1.5 sm:p-1 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center hover:surface-card-hover text-muted-token hover:text-red-400 rounded transition-colors cursor-pointer"
                title={t('muteUser')}
                aria-label={t('muteUser')}
              >
                <VolumeX size={14} />
              </button>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => togglePost(post)}
          aria-expanded={isExpanded}
          className="w-full text-left cursor-pointer rounded"
        >
          <h3 className="text-base sm:text-lg font-bold text-[var(--text-main)] line-clamp-2 sm:truncate leading-tight">
            {post.title}
          </h3>
        </button>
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
                'p-2 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 hover:bg-green-500/10 rounded-lg text-muted-token hover:text-green-500 transition-colors flex items-center justify-center gap-1 cursor-pointer',
                hasVoted && 'text-cyan-400',
              )}
              title={t('quickVote')}
              aria-label={t('quickVote')}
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
              aria-label={t('loadComments')}
            >
              <MessageSquare size={16} />
              <span className="text-[10px] sm:text-xs font-semibold">{post.children}</span>
            </button>
          </div>
        )}
        <div className="flex gap-1 absolute top-2 right-2 sm:static sm:top-auto sm:right-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePost(post);
            }}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? t('showLess') : t('readFullComment')}
            className="text-muted-token p-1.5 sm:p-1 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 hover:surface-card rounded flex justify-center items-center cursor-pointer"
          >
            {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          </button>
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
              aria-label={t('openAndGoToBottom')}
              className="text-muted-token p-1.5 sm:p-1 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 hover:surface-card rounded flex justify-center items-center cursor-pointer"
            >
              <ChevronsDown size={20} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
