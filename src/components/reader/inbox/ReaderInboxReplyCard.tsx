import React, { useState } from 'react';
import {
  X,
  UserCheck,
  MessageSquare,
  RefreshCw,
  ThumbsUp,
  Quote as QuoteIcon,
  ExternalLink,
  GitBranch,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SteemPost } from '../../../types';
import { useReaderStore } from '../../../store/readerStore';
import { useTranslation } from '../../../hooks/useTranslation';
import { useReaderActionsContext } from '../../../context/readerActionsContextCore';
import { ReplyBox } from '../ReplyBox';
import { InboxThreadNode } from './InboxThreadNode';
import { extractPlainExcerpt, makeNodeKey } from '../../../utils/reader/inboxTree';
import { appendQuoteToDraft } from '../../../utils/reader/quoteFormatting';

interface ReaderInboxReplyCardProps {
  reply: SteemPost;
  onImageClick: (e: React.MouseEvent) => void;
  showInlineParentExcerpt?: boolean;
}

export const ReaderInboxReplyCard: React.FC<ReaderInboxReplyCardProps> = ({
  reply,
  onImageClick,
  showInlineParentExcerpt = true,
}) => {
  const { t } = useTranslation();
  const respondedReplies = useReaderStore((s) => s.respondedReplies);
  const voteWeight = useReaderStore((s) => s.voteWeight);

  const {
    currentUser,
    renderContent,
    handleLocalComment,
    handleLocalVote,
    onUploadImage,
    inboxHook,
  } = useReaderActionsContext();
  const {
    setHiddenReplies,
    threads,
    loadingThreads,
    fetchThread,
    childrenByParent,
    parentContext,
    discussionNodes,
    showMyReplies,
    setShowMyReplies,
    replyingTo,
    setReplyingTo,
    floatingCommentBody,
    setFloatingCommentBody,
    openContextModal,
    jumpToFeedComment,
  } = inboxHook;

  const [isReplyExpanded, setIsReplyExpanded] = useState(false);
  const [replyMode, setReplyMode] = useState<'reply' | 'quote' | null>(null);
  const [mountTimestamp] = useState(() => Date.now());

  const replyKey = makeNodeKey(reply.author, reply.permlink);
  const parentKey = makeNodeKey(reply.parent_author, reply.parent_permlink);
  const directParent = discussionNodes?.[parentKey] || parentContext[parentKey];
  const ext = reply as SteemPost & { root_author?: string; root_permlink?: string };
  const isDirectToPost = Boolean(
    directParent ? !directParent.parent_author : ext.root_permlink && reply.parent_permlink === ext.root_permlink,
  );

  const myReply = respondedReplies[reply.permlink];
  const isLong = reply.body.length > 300;
  const displayBody =
    isLong && !isReplyExpanded ? reply.body.substring(0, 300) + '...' : reply.body;

  const isVoted = (reply.active_votes || []).some((v) => v.voter === currentUser);
  const isReplyingHere = replyingTo?.permlink === reply.permlink && replyMode !== null;
  const isMyReplyVisible = showMyReplies.has(reply.permlink);

  // Merge discussion children + lazily fetched children without duplicating self
  const childMap = new Map<string, SteemPost>();
  const mapChildren = childrenByParent?.[replyKey] || [];
  const loadedChildren = threads[reply.permlink] || [];
  [...mapChildren, ...loadedChildren].forEach((c) => {
    const k = makeNodeKey(c.author, c.permlink);
    if (k !== replyKey && !childMap.has(k)) childMap.set(k, c);
  });
  const childNodes = Array.from(childMap.values()).sort(
    (a, b) => new Date(a.created).getTime() - new Date(b.created).getTime(),
  );
  const isBranchOpen = Boolean(threads[reply.permlink] || mapChildren.length > 0);
  const hasMoreUnloaded = (reply.children || 0) > childNodes.length;

  const openReplyMode = (mode: 'reply' | 'quote') => {
    const isSameCard = replyingTo?.permlink === reply.permlink;
    if (isSameCard && replyMode === mode) {
      setReplyMode(null);
      setReplyingTo(null);
      return;
    }

    setReplyingTo(reply);
    setReplyMode(mode);

    if (mode === 'quote') {
      const excerpt = reply.body.length > 220 ? `${reply.body.slice(0, 220)}...` : reply.body;
      setFloatingCommentBody((prev) => appendQuoteToDraft(isSameCard ? prev : '', excerpt));
    } else if (!isSameCard) {
      setFloatingCommentBody('');
    }
  };

  return (
    <div
      id={`inbox-item-${reply.permlink}`}
      className="p-3 bg-[var(--bg-main)]/40 border border-subtle-token rounded-xl space-y-2 relative group/item"
    >
      <button
        type="button"
        onClick={() =>
          setHiddenReplies((prev) => new Set(prev).add(reply.permlink))
        }
        className="absolute top-1.5 right-1.5 p-2 sm:p-1 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center rounded text-muted-token hover:text-red-400 opacity-75 sm:opacity-0 sm:group-hover/item:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
        title={t('hideThisComment')}
        aria-label={t('hideThisComment')}
      >
        <X size={14} />
      </button>

      <div className="flex items-center justify-between pr-8 gap-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="text-xs font-bold text-[var(--accent-hex)]">
            @{reply.author}
          </span>
          {new Date(reply.created + 'Z').getTime() >
            mountTimestamp - 24 * 60 * 60 * 1000 && (
            <span className="text-[8px] bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded-full font-bold uppercase">
              {t('inboxNewBadge')}
            </span>
          )}
          {myReply && (
            <span className="flex items-center gap-0.5 text-[8px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
              <UserCheck size={8} /> {t('inboxRepliedBadge')}
            </span>
          )}
        </div>
        <span className="text-[10px] text-muted-token shrink-0">
          {new Date(reply.created + 'Z').toLocaleString()}
        </span>
      </div>

      {/* Direct parent quote excerpt so user immediately sees what is being replied to */}
      {showInlineParentExcerpt && directParent && (
        <button
          type="button"
          onClick={() => openContextModal?.(reply)}
          className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[var(--bg-sidebar)]/60 border-l-2 border-[var(--accent-hex)]/50 text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-sidebar)] transition-colors cursor-pointer space-y-0.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--accent-hex)]">
              {isDirectToPost ? t('replyToPostLabel') : t('replyToCommentLabel')} · @{directParent.author}
            </span>
            <span className="text-[9px] underline shrink-0">{t('openContextHere')}</span>
          </div>
          <p className="line-clamp-2 italic">
            {directParent.title || extractPlainExcerpt(directParent.body, 140)}
          </p>
        </button>
      )}

      <div className="space-y-2 min-w-0">
        <div
          onClick={onImageClick}
          className="text-xs markdown-body min-w-0 max-w-full overflow-x-hidden opacity-95 [&_img]:cursor-zoom-in [&_img]:max-w-full [&_img]:h-auto"
          dangerouslySetInnerHTML={{
            __html: renderContent(displayBody, reply.permlink),
          }}
        />

        {isLong && (
          <button
            type="button"
            onClick={() => setIsReplyExpanded((prev) => !prev)}
            className="text-[10px] text-[var(--accent-hex)] hover:underline block pt-0.5 font-semibold cursor-pointer"
          >
            {isReplyExpanded ? t('showLess') : t('readFullComment')}
          </button>
        )}
      </div>

      {/* Expand/load child branch */}
      {(reply.children > 0 || childNodes.length > 0) && (
        <div className="pt-0.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchThread(reply.author, reply.permlink)}
            className="text-[10px] text-[var(--accent-hex)] hover:underline flex items-center gap-1 font-semibold cursor-pointer"
          >
            <MessageSquare size={12} />
            {hasMoreUnloaded
              ? t('loadBranchCount').replace('{count}', String(Math.max(1, (reply.children || 0) - childNodes.length)))
              : isBranchOpen
                ? t('showRepliesCount').replace('{count}', String(childNodes.length))
                : t('showRepliesCount').replace('{count}', String(reply.children || 0))}
          </button>
          {loadingThreads.has(reply.permlink) && (
            <RefreshCw size={12} className="animate-spin text-[var(--accent-hex)]" />
          )}
        </div>
      )}

      {/* Recursive tree instead of flat .map */}
      {childNodes.length > 0 && (
        <div className="mt-2 space-y-2">
          {childNodes.map((child) => (
            <InboxThreadNode
              key={makeNodeKey(child.author, child.permlink)}
              node={child}
              depth={1}
              childrenByParent={childrenByParent || {}}
              onImageClick={onImageClick}
              onRefreshParent={fetchThread}
            />
          ))}
        </div>
      )}

      {myReply && childNodes.length === 0 && (
        <div className="surface-sidebar border-l-2 border-green-500/50 p-2 rounded-r-lg space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-bold text-green-400/70 uppercase">
              {t('yourReply')}
            </span>
            <button
              type="button"
              onClick={() =>
                setShowMyReplies((prev) => {
                  const next = new Set(prev);
                  if (next.has(reply.permlink)) next.delete(reply.permlink);
                  else next.add(reply.permlink);
                  return next;
                })
              }
              className="text-[9px] text-muted-token hover:text-primary underline cursor-pointer"
            >
              {isMyReplyVisible ? t('hide') : t('show')}
            </button>
          </div>
          {isMyReplyVisible && (
            <div className="text-[11px] text-muted-token italic font-sans">
              {myReply}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-1.5">
        <button
          type="button"
          onClick={() => handleLocalVote(reply.author, reply.permlink, voteWeight)}
          className={cn(
            'flex items-center gap-1 text-[10px] transition-colors px-2 py-1.5 sm:py-1 min-h-[36px] sm:min-h-0 rounded-lg hover:bg-[var(--bg-card)] cursor-pointer',
            isVoted
              ? 'text-[var(--accent-hex)] font-bold'
              : 'text-muted-token hover:text-[var(--accent-hex)]',
          )}
        >
          <ThumbsUp size={13} className={cn(isVoted && 'fill-[var(--accent-hex)]/20')} />
          {isVoted ? t('inboxVotedBadge') : t('inboxUpvoteBtn')}
        </button>

        <button
          type="button"
          onClick={() => openReplyMode('quote')}
          className={cn(
            'flex items-center gap-1 text-[10px] transition-colors px-2 py-1.5 sm:py-1 min-h-[36px] sm:min-h-0 rounded-lg hover:bg-[var(--bg-card)] cursor-pointer',
            isReplyingHere && replyMode === 'quote'
              ? 'text-green-400 font-bold bg-green-500/10'
              : 'text-muted-token hover:text-green-400',
          )}
        >
          <QuoteIcon size={13} />
          {t('inboxQuoteReplyBtn')}
        </button>

        <button
          type="button"
          onClick={() => openReplyMode('reply')}
          className={cn(
            'flex items-center gap-1 text-[10px] transition-colors px-2 py-1.5 sm:py-1 min-h-[36px] sm:min-h-0 rounded-lg hover:bg-[var(--bg-card)] cursor-pointer',
            isReplyingHere && replyMode === 'reply'
              ? 'text-green-400 font-bold bg-green-500/10'
              : 'text-muted-token hover:text-green-400',
          )}
        >
          <MessageSquare size={13} />
          {t('reply')}
        </button>

        <button
          type="button"
          onClick={() => openContextModal?.(reply)}
          className="flex items-center gap-1 text-[10px] text-muted-token hover:text-[var(--accent-hex)] transition-colors px-2 py-1.5 sm:py-1 min-h-[36px] sm:min-h-0 rounded-lg hover:bg-[var(--bg-card)] cursor-pointer ml-auto"
          title={t('openContextHere')}
        >
          <GitBranch size={12} />
          <span className="hidden sm:inline">{t('openContextHere')}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            jumpToFeedComment?.({
              author: ext.root_author || reply.parent_author,
              permlink: ext.root_permlink || reply.parent_permlink,
              commentAuthor: reply.author,
              commentPermlink: reply.permlink,
            })
          }
          className="flex items-center gap-1 text-[10px] text-muted-token hover:text-[var(--accent-hex)] transition-colors p-1.5 sm:p-1 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 justify-center rounded-lg hover:bg-[var(--bg-card)] cursor-pointer"
          title={t('goToCommentInFeed')}
          aria-label={t('goToCommentInFeed')}
        >
          <ExternalLink size={13} />
        </button>
      </div>

      {isReplyingHere && (
        <ReplyBox
          id={`inbox-reply-textarea-${reply.permlink}`}
          draftKey={`inbox-reply-${reply.permlink}`}
          value={floatingCommentBody}
          onChange={setFloatingCommentBody}
          onUploadImage={onUploadImage}
          renderPreview={(b) => renderContent(b, reply.permlink)}
          placeholder={t('replyToAuthorPlaceholder').replace('{author}', reply.author)}
          onSend={async (body) => {
            await handleLocalComment(reply.author, reply.permlink, body);
            setReplyingTo(null);
            setReplyMode(null);
            setFloatingCommentBody('');
            fetchThread(reply.author, reply.permlink);
          }}
          onCancel={() => {
            setReplyingTo(null);
            setReplyMode(null);
          }}
        />
      )}
    </div>
  );
};
