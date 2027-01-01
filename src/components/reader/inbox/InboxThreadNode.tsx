import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Image as ImageIcon,
  MessageSquare,
  Quote as QuoteIcon,
  RefreshCw,
  ThumbsUp,
  Edit,
  ExternalLink,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SteemPost } from '../../../types';
import { useReaderStore } from '../../../store/readerStore';
import { useTranslation } from '../../../hooks/useTranslation';
import { useReaderActionsContext } from '../../../context/readerActionsContextCore';
import { ReplyBox } from '../ReplyBox';
import { makeNodeKey } from '../../../utils/reader/inboxTree';
import { appendQuoteToDraft } from '../../../utils/reader/quoteFormatting';

export interface InboxThreadNodeProps {
  node: SteemPost;
  depth: number;
  childrenByParent: Record<string, SteemPost[]>;
  onImageClick: (e: React.MouseEvent) => void;
  onRefreshParent?: (author: string, permlink: string) => void;
}

const AUTO_COLLAPSE_DEPTH = 3;

export const InboxThreadNode: React.FC<InboxThreadNodeProps> = React.memo(({
  node,
  depth,
  childrenByParent,
  onImageClick,
  onRefreshParent,
}) => {
  const { t } = useTranslation();
  const loadImages = useReaderStore((s) => s.config.loadImages !== false);
  const revealedImages = useReaderStore((s) => s.revealedImages);
  const revealImage = useReaderStore((s) => s.revealImage);
  const voteWeight = useReaderStore((s) => s.voteWeight);
  const hiddenReplies = useReaderStore((s) => s.hiddenReplies);

  const {
    currentUser,
    renderContent,
    handleLocalComment,
    handleLocalVote,
    onUploadImage,
    inboxHook,
  } = useReaderActionsContext();

  const {
    editingReply,
    setEditingReply,
    threads,
    loadingThreads,
    fetchThread,
    openContextModal,
    jumpToFeedComment,
  } = inboxHook;

  const nodeKey = makeNodeKey(node.author, node.permlink);
  const isOwn = Boolean(currentUser && node.author === currentUser);
  const isUnread = !isOwn && !hiddenReplies.has(node.permlink);
  const isVoted = Boolean(
    currentUser && (node.active_votes || []).some((v) => v.voter === currentUser),
  );

  const [isBranchExpanded, setIsBranchExpanded] = useState(depth < AUTO_COLLAPSE_DEPTH);
  const [replyMode, setReplyMode] = useState<'reply' | 'quote' | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [mountTimestamp] = useState(() => Date.now());

  const diskChildren = childrenByParent[nodeKey] || [];
  const fetchedChildren = threads[node.permlink] || [];
  // Merge discussion map children and lazily fetched children without duplicating
  const childMap = new Map<string, SteemPost>();
  [...diskChildren, ...fetchedChildren].forEach((c) => {
    const k = makeNodeKey(c.author, c.permlink);
    if (k !== nodeKey && !childMap.has(k)) childMap.set(k, c);
  });
  const mergedChildren = Array.from(childMap.values()).sort(
    (a, b) => new Date(a.created).getTime() - new Date(b.created).getTime(),
  );

  const hasUnloadedChildren = (node.children || 0) > mergedChildren.length;
  const isLoadingBranch = loadingThreads.has(node.permlink);
  const isEditingHere = editingReply?.permlink === node.permlink;
  const isNew =
    !isOwn &&
    new Date(node.created + 'Z').getTime() > mountTimestamp - 24 * 60 * 60 * 1000;

  const handleOpenMode = (mode: 'reply' | 'quote') => {
    if (replyMode === mode) {
      setReplyMode(null);
      return;
    }
    setReplyMode(mode);
    if (mode === 'quote') {
      const excerpt = node.body.length > 220 ? `${node.body.slice(0, 220)}...` : node.body;
      setReplyDraft((prev) => appendQuoteToDraft(prev, excerpt));
    }
  };

  const visualIndentClass = depth > 0 ? 'ml-2 sm:ml-3 pl-2.5 sm:pl-3 border-l-2 border-[var(--border-color)]' : '';

  return (
    <div id={`inbox-item-${node.permlink}`} className={cn('space-y-1.5 min-w-0', visualIndentClass)}>
      <div
        className={cn(
          'p-2.5 rounded-xl border space-y-1.5 transition-colors',
          isOwn
            ? 'bg-[var(--accent-hex)]/5 border-[var(--accent-hex)]/25'
            : 'bg-[var(--bg-main)]/40 border-[var(--border-color)]',
        )}
      >
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-bold text-[var(--accent-hex)] truncate">
              @{node.author}
            </span>
            {isOwn && (
              <span className="px-1.5 py-0.5 rounded-full bg-[var(--accent-hex)]/15 text-[var(--accent-hex)] text-[8px] font-bold uppercase">
                {t('ownReplyBadge')}
              </span>
            )}
            {isNew && isUnread && (
              <span className="px-1.5 py-0.5 rounded-full bg-red-500/15 text-red-400 text-[8px] font-bold uppercase">
                {t('inboxNewBadge')}
              </span>
            )}
          </div>
          <span className="text-[var(--text-muted)] shrink-0">
            {new Date(node.created + 'Z').toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>

        {isEditingHere && editingReply ? (
          <ReplyBox
            draftKey={`inbox-edit-${node.permlink}`}
            value={editingReply.body}
            onChange={(txt) =>
              setEditingReply((prev) => (prev ? { ...prev, body: txt } : null))
            }
            placeholder={t('editCommentPlaceholder')}
            onUploadImage={onUploadImage}
            renderPreview={(b) => renderContent(b, node.permlink)}
            onCancel={() => setEditingReply(null)}
            onSend={async (body) => {
              await handleLocalComment(
                node.parent_author,
                node.parent_permlink,
                body,
                editingReply.permlink,
              );
              setEditingReply(null);
              if (onRefreshParent) onRefreshParent(node.parent_author, node.parent_permlink);
              else fetchThread(node.parent_author, node.parent_permlink);
            }}
          />
        ) : (
          <>
            <div
              onClick={onImageClick}
              className="markdown-body text-[11px] min-w-0 max-w-full overflow-x-hidden [&_img]:cursor-zoom-in [&_img]:max-w-full [&_img]:h-auto"
              dangerouslySetInnerHTML={{
                __html: renderContent(node.body, node.permlink),
              }}
            />
            {!loadImages && !revealedImages.has(node.permlink) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  revealImage(node.permlink);
                }}
                className="flex items-center gap-1.5 mt-1 text-[9px] text-[var(--accent-hex)] font-bold cursor-pointer"
              >
                <ImageIcon size={13} /> {t('showPhoto')}
              </button>
            )}
          </>
        )}

        <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px]">
          <button
            type="button"
            onClick={() => handleLocalVote(node.author, node.permlink, voteWeight)}
            className={cn(
              'inline-flex items-center gap-1 px-2 py-1 min-h-[32px] sm:min-h-0 rounded-lg hover:bg-[var(--bg-card)] cursor-pointer transition-colors',
              isVoted ? 'text-[var(--accent-hex)] font-bold' : 'text-[var(--text-muted)] hover:text-[var(--accent-hex)]',
            )}
          >
            <ThumbsUp size={12} className={cn(isVoted && 'fill-[var(--accent-hex)]/20')} />
            <span>{(node.active_votes || []).length}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenMode('quote')}
            className={cn(
              'inline-flex items-center gap-1 px-2 py-1 min-h-[32px] sm:min-h-0 rounded-lg hover:bg-[var(--bg-card)] cursor-pointer transition-colors',
              replyMode === 'quote' ? 'text-green-400 font-bold bg-green-500/10' : 'text-[var(--text-muted)] hover:text-green-400',
            )}
          >
            <QuoteIcon size={12} />
            <span>{t('inboxQuoteReplyBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenMode('reply')}
            className={cn(
              'inline-flex items-center gap-1 px-2 py-1 min-h-[32px] sm:min-h-0 rounded-lg hover:bg-[var(--bg-card)] cursor-pointer transition-colors',
              replyMode === 'reply' ? 'text-green-400 font-bold bg-green-500/10' : 'text-[var(--text-muted)] hover:text-green-400',
            )}
          >
            <MessageSquare size={12} />
            <span>{t('reply')}</span>
          </button>

          {isOwn && (
            <button
              type="button"
              onClick={() => setEditingReply({ permlink: node.permlink, body: node.body })}
              className="inline-flex items-center gap-1 px-2 py-1 min-h-[32px] sm:min-h-0 rounded-lg text-amber-500/80 hover:text-amber-400 hover:bg-[var(--bg-card)] cursor-pointer"
            >
              <Edit size={12} />
              <span>{t('edit')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openContextModal?.(node)}
            className="inline-flex items-center gap-1 px-2 py-1 min-h-[32px] sm:min-h-0 rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-hex)] hover:bg-[var(--bg-card)] cursor-pointer ml-auto"
            title={t('openContextHere')}
          >
            <span>{t('openContextHere')}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              jumpToFeedComment?.({
                author: node.author,
                permlink: node.permlink,
                commentAuthor: node.author,
                commentPermlink: node.permlink,
              })
            }
            className="inline-flex items-center p-1 min-h-[32px] min-w-[32px] sm:min-h-0 sm:min-w-0 justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-hex)] hover:bg-[var(--bg-card)] cursor-pointer"
            title={t('goToCommentInFeed')}
            aria-label={t('goToCommentInFeed')}
          >
            <ExternalLink size={12} />
          </button>
        </div>

        {replyMode && (
          <div className="pt-1.5">
            <ReplyBox
              draftKey={`inbox-reply-${node.permlink}`}
              value={replyDraft}
              onChange={setReplyDraft}
              onUploadImage={onUploadImage}
              renderPreview={(b) => renderContent(b, node.permlink)}
              placeholder={t('replyToAuthorPlaceholder').replace('{author}', node.author)}
              onSend={async (body) => {
                await handleLocalComment(node.author, node.permlink, body);
                setReplyMode(null);
                setReplyDraft('');
                fetchThread(node.author, node.permlink);
              }}
              onCancel={() => {
                setReplyMode(null);
              }}
            />
          </div>
        )}
      </div>

      {/* Lazy branch load / expand controls at ANY depth */}
      {(mergedChildren.length > 0 || hasUnloadedChildren) && (
        <div className="space-y-1.5">
          {mergedChildren.length > 0 && !isBranchExpanded && (
            <button
              type="button"
              onClick={() => setIsBranchExpanded(true)}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--accent-hex)] hover:underline px-1 cursor-pointer"
            >
              <ChevronRight size={12} />
              <span>
                {t('expandSubBranch').replace('{count}', String(Math.max(mergedChildren.length, node.children || 0)))}
              </span>
            </button>
          )}

          {isBranchExpanded && mergedChildren.length > 0 && (
            <div className="space-y-1.5">
              {depth >= AUTO_COLLAPSE_DEPTH && (
                <button
                  type="button"
                  onClick={() => setIsBranchExpanded(false)}
                  className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] px-1 cursor-pointer"
                >
                  <ChevronDown size={12} />
                  <span>{t('collapseSubBranch')}</span>
                </button>
              )}
              {mergedChildren.map((child) => (
                <InboxThreadNode
                  key={makeNodeKey(child.author, child.permlink)}
                  node={child}
                  depth={depth + 1}
                  childrenByParent={childrenByParent}
                  onImageClick={onImageClick}
                  onRefreshParent={fetchThread}
                />
              ))}
            </div>
          )}

          {hasUnloadedChildren && (
            <button
              type="button"
              disabled={isLoadingBranch}
              onClick={() => {
                setIsBranchExpanded(true);
                fetchThread(node.author, node.permlink);
              }}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--accent-hex)] hover:underline px-1 cursor-pointer disabled:opacity-60"
            >
              {isLoadingBranch ? (
                <RefreshCw size={11} className="animate-spin" />
              ) : (
                <ChevronDown size={12} />
              )}
              <span>
                {t('loadBranchCount').replace(
                  '{count}',
                  String(Math.max(1, (node.children || 0) - mergedChildren.length)),
                )}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
});

InboxThreadNode.displayName = 'InboxThreadNode';
