import React from 'react';
import { GitBranch, X, ChevronDown, ChevronUp, RefreshCw, ExternalLink, AlertCircle } from 'lucide-react';
import { SteemPost } from '../../../types';
import { useTranslation } from '../../../hooks/useTranslation';
import { useReaderActionsContext } from '../../../context/readerActionsContextCore';
import { buildAncestorChain, extractPlainExcerpt, makeNodeKey } from '../../../utils/reader/inboxTree';

interface ReaderInboxThreadContextProps {
  threadKey: string;
  rootAuthor: string;
  rootPermlink: string;
  threadReplies: SteemPost[];
  firstReply: SteemPost;
  hiddenCount: number;
  isThreadExpanded: boolean;
  totalRepliesCount: number;
}

export const ReaderInboxThreadContext: React.FC<ReaderInboxThreadContextProps> = ({
  threadKey,
  rootAuthor,
  rootPermlink,
  threadReplies,
  firstReply,
  hiddenCount,
  isThreadExpanded,
  totalRepliesCount,
}) => {
  const { t } = useTranslation();
  const { inboxHook } = useReaderActionsContext();
  const {
    parentContext,
    discussionNodes,
    loadingContext,
    loadingDiscussions,
    failedContextKeys,
    fetchParentContext,
    fetchDiscussion,
    openContextModal,
    jumpToFeedComment,
    setHiddenReplies,
    setExpandedInboxThreads,
  } = inboxHook;

  // Walk full ancestor chain without artificial depth < 4 cap
  const directParentKey = makeNodeKey(firstReply.parent_author, firstReply.parent_permlink);
  const fullChain = buildAncestorChain(
    firstReply.parent_author,
    firstReply.parent_permlink,
    parentContext,
    discussionNodes || {},
  );
  const rootPost = discussionNodes?.[threadKey] || parentContext[threadKey];
  const isDirectToRootPost = firstReply.parent_permlink === rootPermlink && firstReply.parent_author === rootAuthor;

  const isLoading =
    Boolean(loadingContext?.has(directParentKey)) ||
    Boolean(loadingDiscussions?.has(threadKey));
  const hasFailed =
    Boolean(failedContextKeys?.has(directParentKey)) ||
    Boolean(failedContextKeys?.has(threadKey));

  // Show direct parent immediately (and full chain when already loaded or expanded)
  const visibleChain = isThreadExpanded ? fullChain : fullChain.slice(-2);
  const hasHiddenAncestors = fullChain.length > visibleChain.length;

  return (
    <>
      <div className="border-b border-subtle-token pb-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] uppercase tracking-wider font-bold text-muted-token flex items-center gap-1.5 min-w-0 truncate">
            <GitBranch size={12} className="text-[var(--accent-hex)] rotate-180 shrink-0" />
            <span className="truncate">
              {isDirectToRootPost ? t('replyToPostLabel') : t('threadDialog')} @{rootAuthor || firstReply.parent_author}
            </span>
          </span>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => openContextModal?.(firstReply)}
              className="text-[10px] text-[var(--accent-hex)] hover:underline px-1.5 py-0.5 rounded cursor-pointer"
              title={t('openContextHere')}
            >
              {t('openContextHere')}
            </button>
            <button
              type="button"
              onClick={() =>
                jumpToFeedComment?.({
                  author: rootAuthor || firstReply.parent_author,
                  permlink: rootPermlink || firstReply.parent_permlink,
                  commentAuthor: firstReply.author,
                  commentPermlink: firstReply.permlink,
                })
              }
              className="p-1 rounded text-muted-token hover:text-[var(--accent-hex)] cursor-pointer"
              title={t('goToCommentInFeed')}
              aria-label={t('goToCommentInFeed')}
            >
              <ExternalLink size={12} />
            </button>
            <button
              type="button"
              onClick={() => {
                setHiddenReplies((prev) => {
                  const next = new Set(prev);
                  threadReplies.forEach((r) => next.add(r.permlink));
                  return next;
                });
              }}
              className="text-[10px] text-muted-token hover:text-red-400 opacity-75 sm:opacity-0 sm:group-hover/thread:opacity-100 transition-opacity flex items-center gap-1 cursor-pointer"
              title={t('markThreadAsRead')}
            >
              <X size={13} />
              <span className="hidden sm:inline">{t('hideThread')}</span>
            </button>
          </div>
        </div>

        {/* Explicit loading vs failed+retry vs immediate excerpt */}
        {visibleChain.length === 0 ? (
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-token p-2.5 bg-[var(--bg-sidebar)]/40 border border-subtle-token rounded-xl">
            <span className="flex items-center gap-1.5 min-w-0">
              {hasFailed ? (
                <>
                  <AlertCircle size={13} className="text-red-400 shrink-0" />
                  <span className="text-red-400 truncate">{t('contextLoadFailed')}</span>
                </>
              ) : (
                <>
                  {isLoading && <RefreshCw size={12} className="animate-spin text-[var(--accent-hex)] shrink-0" />}
                  <span className="truncate">{t('contextLoading')}</span>
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => {
                if (rootAuthor && rootPermlink) {
                  fetchDiscussion?.(rootAuthor, rootPermlink, true);
                }
                fetchParentContext(firstReply.parent_author, firstReply.parent_permlink, true);
              }}
              className="text-[10px] font-semibold text-[var(--accent-hex)] hover:underline shrink-0 cursor-pointer"
            >
              {hasFailed ? t('retryLoad') : t('refreshContext')}
            </button>
          </div>
        ) : (
          <div className="space-y-1.5 border-l-2 border-token pl-3">
            {hasHiddenAncestors && (
              <button
                type="button"
                onClick={() => {
                  fetchDiscussion?.(rootAuthor, rootPermlink);
                  setExpandedInboxThreads((prev) => new Set(prev).add(threadKey));
                }}
                className="text-[10px] font-semibold text-[var(--accent-hex)] hover:underline cursor-pointer"
              >
                ↑ {t('showFullChain')} ({fullChain.length})
              </button>
            )}

            {visibleChain.map((p) => {
              const isPostRoot = !p.parent_author || p.parent_author === '';
              return (
                <div
                  key={makeNodeKey(p.author, p.permlink)}
                  className="p-2.5 bg-[var(--bg-sidebar)]/60 rounded-xl border border-subtle-token text-[11px] text-secondary space-y-1"
                >
                  <div className="flex justify-between items-center gap-2 text-[10px]">
                    <span className="font-bold text-[var(--accent-hex)] truncate">
                      {isPostRoot ? `${t('replyToPostLabel')} · ` : ''}@{p.author}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-muted-token">
                        {new Date(p.created + 'Z').toLocaleDateString()}
                      </span>
                      {!isPostRoot && (
                        <button
                          type="button"
                          onClick={() => fetchParentContext(p.parent_author, p.parent_permlink, true)}
                          className="text-[var(--accent-hex)] hover:underline font-semibold cursor-pointer"
                        >
                          {t('contextUp')}
                        </button>
                      )}
                    </div>
                  </div>
                  {isPostRoot && p.title && (
                    <div className="font-semibold text-[var(--text-main)] text-[11px] line-clamp-1">
                      {p.title}
                    </div>
                  )}
                  <div className="line-clamp-3 text-muted-token font-sans italic">
                    {extractPlainExcerpt(p.body, 180)}
                  </div>
                  {!isPostRoot && rootPost?.title && p === visibleChain[visibleChain.length - 1] && (
                    <div className="text-[9px] text-[var(--text-muted)] truncate pt-0.5">
                      {rootPost.title}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => {
            fetchDiscussion?.(rootAuthor, rootPermlink);
            setExpandedInboxThreads((prev) => {
              const next = new Set(prev);
              next.add(threadKey);
              return next;
            });
          }}
          className="w-full py-2 surface-sidebar hover:surface-card border border-token rounded-xl text-[11px] text-[var(--accent-hex)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <ChevronDown size={14} />
          {t('showMoreComments')} ({hiddenCount}) {t('inThisThread')}
        </button>
      )}

      {isThreadExpanded && totalRepliesCount > 1 && (
        <button
          type="button"
          onClick={() => {
            setExpandedInboxThreads((prev) => {
              const next = new Set(prev);
              next.delete(threadKey);
              return next;
            });
          }}
          className="w-full py-1 surface-sidebar hover:surface-card border border-token rounded-xl text-[11px] text-muted-token hover:text-primary flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <ChevronUp size={14} />
          {t('collapseThread')}
        </button>
      )}
    </>
  );
};
