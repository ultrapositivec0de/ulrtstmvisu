import React, { useState, useEffect } from 'react';
import {
  RefreshCw,
  Trash2,
  Edit,
  ThumbsUp,
  MessageSquare,
  Quote as QuoteIcon,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { callWithFallback } from '../../lib/steem';
import { SteemPost } from '../../types';
import { useTranslation } from '../../hooks/useTranslation';
import { useLightboxStore } from '../../store/lightboxStore';
import { useReaderStore } from '../../store/readerStore';
import { useFeedbackStore } from '../../store/feedbackStore';
import { useReaderActionsContext } from '../../context/readerActionsContextCore';
import { resolveCanonicalImgFromElement } from '../../services/imageCacheDb';
import { ReplyBox } from './ReplyBox';

export interface CommentItemProps {
  comment: SteemPost;
  onSelection?: (post: SteemPost, e?: React.MouseEvent | MouseEvent) => void;
  fontSize?: number;
}

export const CommentItem: React.FC<CommentItemProps> = React.memo(({
  comment,
  onSelection,
  fontSize,
}) => {
  const { t } = useTranslation();
  const voteWeight = useReaderStore((s) => s.voteWeight);
  const excludeMuted = useReaderStore((s) => s.config.excludeMuted);
  const config = useReaderStore((s) => s.config);
  const openProfile = useReaderStore((s) => s.openProfile);

  const {
    currentUser,
    handleLocalVote,
    handleLocalComment,
    renderContent,
    onDeleteComment,
    onUploadImage,
    mutedUsers,
    currentFontSize,
    interactionHook,
  } = useReaderActionsContext();

  const isFragmentMode =
    interactionHook?.fragmentSelectModeFor === `${comment.author}/${comment.permlink}`;

  const resolvedFontSize = fontSize ?? currentFontSize;

  const [localComment, setLocalComment] = useState(comment);
  const [showReply, setShowReply] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [replyBody, setReplyBody] = useState('');
  const [editBody, setEditBody] = useState('');
  const [replies, setReplies] = useState<SteemPost[]>([]);
  const [loadingReplies, setLoadingReplies] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setLocalComment(comment);
    interactionHook?.registerSelectablePost?.(comment);
  }, [comment, interactionHook]);

  const fetchReplies = async (force: boolean = false) => {
    if (!force && localComment.children === 0) return;
    setLoadingReplies(true);
    try {
      const result: SteemPost[] = await callWithFallback(
        'condenser_api.get_content_replies',
        [localComment.author, localComment.permlink],
      );
      const filtered = result.filter((r) => {
        if (config.onlyWhitelist && config.whiteList.length > 0) {
          if (!config.whiteList.includes(r.author)) return false;
        } else if (config.blackList.includes(r.author)) {
          return false;
        }
        const isMuted = excludeMuted && mutedUsers.includes(r.author);
        return !isMuted;
      });
      setReplies(filtered);
    } catch (err) {
      console.error('Failed to fetch replies:', err);
    } finally {
      setLoadingReplies(false);
    }
  };

  const isOwn = localComment.author === currentUser;
  const canDelete =
    isOwn && replies.length === 0 && localComment.active_votes.length === 0;

  return (
    <div
      id={`comment-${localComment.permlink}`}
      className="pl-4 border-l-2 border-[var(--border-color)] space-y-2 relative group transition-colors duration-500 min-w-0 max-w-full overflow-x-hidden"
      onMouseUp={(e) => onSelection?.(localComment, e)}
    >
      {isDeleting && (
        <div className="absolute inset-0 bg-[var(--bg-main)]/60 backdrop-blur-sm z-10 flex items-center justify-center">
          <RefreshCw size={24} className="animate-spin text-red-500" />
        </div>
      )}
      <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openProfile(localComment.author);
            }}
            className="font-bold text-cyan-400/80 hover:text-cyan-400 hover:underline cursor-pointer"
          >
            @{localComment.author}
          </button>
          <span>
            •{' '}
            {new Date(localComment.created + 'Z').toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>
        {isOwn && (
          <div
            className="flex items-center gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
            style={{ opacity: isEditing ? 1 : undefined }}
          >
            {canDelete && (
              <button
                type="button"
                onClick={async () => {
                  const confirmed = await useFeedbackStore
                    .getState()
                    .confirmDialog(t('confirmDeleteComment'), t('deleteComment'));
                  if (confirmed) {
                    setIsDeleting(true);
                    try {
                      if (onDeleteComment) {
                        await onDeleteComment(localComment.author, localComment.permlink);
                      }
                      setLocalComment((prev) => ({
                        ...prev,
                        body: '*' + t('commentDeleted') + '*',
                      }));
                    } catch (e) {
                      console.error(e);
                    }
                    setIsDeleting(false);
                  }
                }}
                className="p-1.5 sm:p-1 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center rounded text-red-500 hover:text-red-400 cursor-pointer"
                title={t('deleteComment')}
                aria-label={t('deleteComment')}
              >
                <Trash2 size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditBody(localComment.body);
                setIsEditing(!isEditing);
                setShowReply(false);
              }}
              className="p-1.5 sm:p-1 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center rounded text-yellow-500 hover:text-yellow-400 cursor-pointer"
              title={t('editComment')}
              aria-label={t('editComment')}
            >
              <Edit size={16} />
            </button>
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="mt-2 py-2 p-2 border border-[var(--border-color)] rounded bg-[var(--bg-card)]/60">
          <ReplyBox
            draftKey={`comment-edit-${localComment.permlink}`}
            value={editBody}
            onChange={setEditBody}
            placeholder={t('editYourCommentPlaceholder')}
            onUploadImage={onUploadImage}
            onSend={async (body) => {
              await handleLocalComment(
                localComment.parent_author,
                localComment.parent_permlink,
                body,
                localComment.permlink,
              );
              setIsEditing(false);
              setLocalComment((prev) => ({ ...prev, body }));
            }}
            onCancel={() => setIsEditing(false)}
          />
        </div>
      ) : (
        <>
          {isFragmentMode && (
            <div className="mb-1.5 px-2 py-1 rounded-md bg-[var(--accent-hex)]/10 border border-[var(--accent-hex)]/30 text-[10px] font-medium text-[var(--accent-hex)]">
              {t('tapParagraphToQuote')}
            </div>
          )}
          <div
            data-selectable-post-key={`${localComment.author}/${localComment.permlink}`}
            className={cn(
              'text-sm markdown-body min-w-0 max-w-full overflow-x-hidden opacity-90 leading-relaxed transition-all [&_img]:cursor-zoom-in [&_img]:transition-transform hover:[&_img]:opacity-95',
              isFragmentMode &&
                'cursor-pointer [&_p]:rounded [&_p]:px-1.5 [&_p]:py-0.5 [&_p]:border [&_p]:border-dashed [&_p]:border-[var(--accent-hex)]/40 [&_p]:hover:bg-[var(--accent-hex)]/10',
            )}
            onClick={(e) => {
              const target = e.target as HTMLElement | null;
              if (!target) return;
              if (isFragmentMode) {
                const block = (target.closest('p, li, blockquote, pre') as HTMLElement | null) || (e.currentTarget as HTMLElement);
                e.preventDefault();
                e.stopPropagation();
                interactionHook?.selectFragmentFromElement?.(localComment, block);
                return;
              }
              const img = target.tagName === 'IMG' ? (target as HTMLImageElement) : target.closest('img');
              const canonical = img ? resolveCanonicalImgFromElement(img) : '';
              if (img && canonical) {
                e.preventDefault();
                e.stopPropagation();
                useLightboxStore.getState().openLightbox(canonical, img.alt || '');
              }
            }}
            style={resolvedFontSize ? { fontSize: `${Math.max(12, resolvedFontSize - 2)}px` } : undefined}
            dangerouslySetInnerHTML={{ __html: renderContent(localComment.body) }}
          />
        </>
      )}

      <div className="flex items-center gap-4 text-[10px]">
        {(() => {
          const cleanCurrentUser = (currentUser || '').trim().replace(/^@+/, '').toLowerCase();
          const hasVoted = Boolean(
            cleanCurrentUser &&
              localComment.active_votes.some(
                (v) => (v?.voter || '').trim().replace(/^@+/, '').toLowerCase() === cleanCurrentUser && (v?.weight ?? v?.percent ?? 1) !== 0,
              ),
          );
          return (
            <button
              onClick={async () => {
                if (cleanCurrentUser) {
                  setLocalComment((prev) => {
                    const existing = Array.isArray(prev.active_votes) ? prev.active_votes : [];
                    if (voteWeight === 0) {
                      return {
                        ...prev,
                        active_votes: existing.filter(
                          (v) => (v?.voter || '').trim().replace(/^@+/, '').toLowerCase() !== cleanCurrentUser,
                        ),
                      };
                    }
                    const existingIdx = existing.findIndex(
                      (v) => (v?.voter || '').trim().replace(/^@+/, '').toLowerCase() === cleanCurrentUser,
                    );
                    if (existingIdx !== -1) {
                      const updated = [...existing];
                      updated[existingIdx] = {
                        ...updated[existingIdx],
                        weight: voteWeight,
                        percent: voteWeight,
                      };
                      return { ...prev, active_votes: updated };
                    }
                    return {
                      ...prev,
                      active_votes: [
                        ...existing,
                        { voter: cleanCurrentUser, weight: voteWeight, percent: voteWeight },
                      ],
                    };
                  });
                }
                await handleLocalVote(localComment.author, localComment.permlink, voteWeight);
              }}
              className={cn(
                'flex items-center gap-1 min-h-[36px] px-2 sm:min-h-0 sm:px-0 hover:text-cyan-400 transition-colors cursor-pointer rounded',
                hasVoted && 'text-cyan-400',
              )}
            >
              <ThumbsUp
                size={16}
                className={cn(hasVoted && 'fill-cyan-400/20')}
              />
              <span>{localComment.active_votes.length}</span>
            </button>
          );
        })()}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            setShowReply(!showReply);
            setIsEditing(false);
          }}
          className={cn(
            'flex items-center gap-1 min-h-[36px] px-2 sm:min-h-0 sm:px-0 hover:text-green-400 transition-colors post-actions cursor-pointer rounded',
            showReply && 'text-green-400',
          )}
        >
          <MessageSquare size={16} />
          <span>{t('reply')}</span>
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            interactionHook?.toggleFragmentSelectMode?.(localComment);
          }}
          className={cn(
            'flex items-center gap-1 min-h-[36px] px-2 sm:min-h-0 sm:px-0 hover:text-[var(--accent-hex)] transition-colors post-actions cursor-pointer rounded',
            isFragmentMode && 'text-[var(--accent-hex)]',
          )}
          title={t('selectFragment')}
          aria-label={t('selectFragment')}
        >
          <QuoteIcon size={14} />
          <span className="hidden sm:inline">{t('selectFragment')}</span>
        </button>
        {localComment.children > 0 && replies.length === 0 && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              fetchReplies();
            }}
            className="text-cyan-500 hover:underline flex items-center gap-1 post-actions"
          >
            {loadingReplies ? (
              <RefreshCw size={14} className="animate-spin" />
            ) : (
              <span>{t('showReplies')} ({localComment.children})</span>
            )}
          </button>
        )}
      </div>

      {showReply && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-2 py-2 inline-reply-container"
        >
          <ReplyBox
            draftKey={`comment-reply-${localComment.permlink}`}
            value={replyBody}
            onChange={setReplyBody}
            onUploadImage={onUploadImage}
            placeholder={`${t('replyTo')} @${localComment.author}`}
            onSend={async (body) => {
              const activeUser = currentUser || 'you';
              const tempPermlink = `re-${localComment.author.replace(/\./g, '')}-${Date.now()}`;
              const optimisticReply: SteemPost = {
                author: activeUser,
                permlink: tempPermlink,
                category: localComment.category || '',
                title: '',
                body: body,
                json_metadata: JSON.stringify({ tags: [], app: 'steem-editor', format: 'markdown' }),
                created: new Date().toISOString().replace('Z', ''),
                active_votes: [],
                children: 0,
                parent_author: localComment.author,
                parent_permlink: localComment.permlink,
              };

              setReplies((prev) => [...prev, optimisticReply]);

              setLocalComment((prev) => ({
                ...prev,
                children: prev.children + 1,
              }));

              await handleLocalComment(localComment.author, localComment.permlink, body);
              setReplyBody('');
              setShowReply(false);

              setTimeout(() => {
                fetchReplies(true);
              }, 4000);
            }}
            onCancel={() => setShowReply(false)}
          />
        </div>
      )}

      {replies.length > 0 && (
        <div className="mt-3 space-y-3">
          {replies.map((reply) => (
            <CommentItem
              key={`${reply.author}/${reply.permlink}`}
              comment={reply}
              onSelection={onSelection}
              fontSize={resolvedFontSize}
            />
          ))}
        </div>
      )}
    </div>
  );
});

CommentItem.displayName = 'CommentItem';
