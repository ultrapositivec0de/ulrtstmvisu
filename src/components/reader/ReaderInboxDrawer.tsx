import React from 'react';
import {
  Bell,
  CheckCheck,
  RefreshCw,
  X,
  UserX,
  ChevronDown,
  Eye,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { ReaderConfig, SteemPost } from '../../types';
import { resolveCanonicalImgFromElement } from '../../services/imageCacheDb';
import { useLightboxStore } from '../../store/lightboxStore';
import { ReaderInboxThreadContext } from './inbox/ReaderInboxThreadContext';
import { ReaderInboxReplyCard } from './inbox/ReaderInboxReplyCard';

export interface ReaderInboxDrawerProps {
  showInbox: boolean;
  setShowInbox: (show: boolean | ((prev: boolean) => boolean)) => void;
  isRefreshingInbox: boolean;
  currentUser?: string | null;
  fetchInbox: (arg1?: boolean | { forceNetwork?: boolean; loadMore?: boolean; silent?: boolean }, silentArg?: boolean) => void;
  loadingInbox: boolean;
  inbox: SteemPost[];
  hiddenReplies: Set<string>;
  setHiddenReplies: React.Dispatch<React.SetStateAction<Set<string>>>;
  parentContext: Record<string, SteemPost>;
  fetchParentContext: (author: string, permlink: string) => void;
  expandedInboxThreads: Set<string>;
  setExpandedInboxThreads: React.Dispatch<React.SetStateAction<Set<string>>>;
  respondedReplies: Record<string, string>;
  expandedReplies: Set<string>;
  setExpandedReplies: React.Dispatch<React.SetStateAction<Set<string>>>;
  renderContent: (body: string, permlink?: string) => string;
  threads: Record<string, SteemPost[]>;
  threadHistory?: Record<string, SteemPost[]>;
  loadingThreads: Set<string>;
  fetchThread: (author: string, permlink: string) => void;
  editingReply: { permlink: string; body: string } | null;
  setEditingReply: React.Dispatch<React.SetStateAction<{ permlink: string; body: string } | null>>;
  onUploadImage?: (file: File) => Promise<string>;
  handleLocalComment: (parentAuthor: string, parentPermlink: string, body: string, editPermlink?: string) => Promise<void>;
  config: ReaderConfig;
  revealedImages: Set<string>;
  setRevealedImages: React.Dispatch<React.SetStateAction<Set<string>>>;
  showMyReplies: Set<string>;
  setShowMyReplies: React.Dispatch<React.SetStateAction<Set<string>>>;
  handleLocalVote: (author: string, permlink: string, weight: number) => Promise<void>;
  voteWeight: number;
  replyingTo: SteemPost | null;
  setReplyingTo: React.Dispatch<React.SetStateAction<SteemPost | null>>;
  floatingCommentBody: string;
  setFloatingCommentBody: (b: string) => void;
  inboxLimit: number;
  t: (key: any) => string;
}

export const ReaderInboxDrawer: React.FC<ReaderInboxDrawerProps> = React.memo(({
  showInbox,
  setShowInbox,
  isRefreshingInbox,
  currentUser,
  fetchInbox,
  loadingInbox,
  inbox,
  hiddenReplies,
  setHiddenReplies,
  parentContext,
  fetchParentContext,
  expandedInboxThreads,
  setExpandedInboxThreads,
  respondedReplies,
  expandedReplies,
  setExpandedReplies,
  renderContent,
  threads,
  loadingThreads,
  fetchThread,
  editingReply,
  setEditingReply,
  onUploadImage,
  handleLocalComment,
  config,
  revealedImages,
  setRevealedImages,
  showMyReplies,
  setShowMyReplies,
  handleLocalVote,
  voteWeight,
  replyingTo,
  setReplyingTo,
  floatingCommentBody,
  setFloatingCommentBody,
  inboxLimit,
  t,
}) => {
  const [showHiddenInDrawer, setShowHiddenInDrawer] = React.useState(false);

  const handleInboxImageClick = React.useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const img = target.tagName === 'IMG' ? (target as HTMLImageElement) : target.closest('img');
    const canonical = img ? resolveCanonicalImgFromElement(img) : '';
    if (img && canonical) {
      e.preventDefault();
      e.stopPropagation();
      useLightboxStore.getState().openLightbox(canonical, img.alt || '');
    }
  }, []);

  const groupedMap: Record<string, SteemPost[]> = {};
  const hiddenInLoadedCount = inbox.filter((r) => hiddenReplies.has(r.permlink)).length;
  const repliesToDisplay = showHiddenInDrawer
    ? inbox
    : inbox.filter((r) => !hiddenReplies.has(r.permlink));

  repliesToDisplay.forEach((reply) => {
    const key = `${reply.parent_author}/${reply.parent_permlink}`;
    if (!groupedMap[key]) {
      groupedMap[key] = [];
    }
    groupedMap[key].push(reply);
  });

  const sortedThreadKeys = Object.keys(groupedMap).sort((keyA, keyB) => {
    const latestA = Math.max(...groupedMap[keyA].map((r) => new Date(r.created).getTime()));
    const latestB = Math.max(...groupedMap[keyB].map((r) => new Date(r.created).getTime()));
    return latestB - latestA;
  });

  return (
    <AnimatePresence>
      {showInbox && (
        <motion.div
          key="reader-inbox-drawer"
          initial={{ opacity: 0, x: 300 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 300 }}
          className="fixed right-0 z-[160] w-full max-w-md bg-[var(--modal-bg)] border-l border-[var(--border-color)] shadow-2xl flex flex-col pointer-events-auto top-[env(safe-area-inset-top,0px)] sm:top-[calc(var(--header-height,3.5rem)+env(safe-area-inset-top,0px))]"
          style={{
            bottom: 'calc(var(--has-bottom-bar, 0) * 4rem + env(safe-area-inset-bottom, 0px))',
            maxHeight: 'calc(100dvh - calc(var(--header-height, 3.5rem) + env(safe-area-inset-top, 0px)) - calc(var(--has-bottom-bar, 0) * 4rem + env(safe-area-inset-bottom, 0px)))',
          }}
        >
          <div className="p-3 sm:p-4 border-b border-[var(--border-color)] flex items-center justify-between gap-2 bg-[var(--bg-card)] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-base sm:text-lg font-bold flex items-center gap-2 truncate">
                <Bell
                  size={20}
                  className={cn(
                    'text-cyan-400 shrink-0',
                    isRefreshingInbox && 'animate-pulse'
                  )}
                />
                <span className="truncate">{t('inbox')}</span>
              </h2>
              {inbox.filter((r) => !hiddenReplies.has(r.permlink)).length > 0 && (
                <button
                  onClick={() => {
                    const visiblePermlinks = inbox
                      .filter((r) => !hiddenReplies.has(r.permlink))
                      .map((r) => r.permlink);
                    setHiddenReplies((prev) => {
                      const next = new Set(prev);
                      visiblePermlinks.forEach((p) => next.add(p));
                      return next;
                    });
                  }}
                  className="text-[10px] text-muted-token hover:text-red-400 flex items-center gap-1 transition-colors px-2 py-1 bg-[var(--bg-card)]/80 rounded-lg hover:bg-red-500/10 shrink-0 border border-subtle-token"
                  title={t('markAllRead')}
                >
                  <CheckCheck size={14} />
                  <span className="hidden sm:inline">{t('markAllRead')}</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              {currentUser && (
                <button
                  type="button"
                  onClick={() => fetchInbox({ forceNetwork: true, silent: true })}
                  className="p-1.5 sm:p-2 bg-[var(--bg-card)]/60 hover:surface-card border border-subtle-token rounded-xl text-muted-token hover:text-cyan-400 transition-colors cursor-pointer"
                  title={t('readerNavRefresh')}
                >
                  <RefreshCw
                    size={17}
                    className={cn(
                      (loadingInbox || isRefreshingInbox) && 'animate-spin text-cyan-400'
                    )}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowInbox(false)}
                className="p-1.5 sm:p-2 bg-[var(--bg-card)]/80 hover:bg-red-500/20 text-secondary hover:text-red-400 rounded-xl border border-token hover:border-red-500/40 transition-all cursor-pointer shadow-sm active:scale-95"
                title={t('closeModalAria')}
                aria-label={t('closeModalAria')}
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div
            className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar"
            style={{
              paddingBottom: 'calc(var(--app-bottom-total, 4rem) + 1.5rem)',
            }}
          >
            {!currentUser ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-token text-center px-8">
                <UserX size={48} className="mb-4 opacity-20" />
                <p className="text-sm font-bold text-secondary mb-1">
                  Login Required
                </p>
                <p className="text-xs">
                  Please login in the Vault or Enter your username to see replies.
                </p>
              </div>
            ) : loadingInbox ? (
              <div className="flex flex-col items-center justify-center h-40 text-muted-token">
                <RefreshCw className="animate-spin mb-2" />
                <p className="text-xs">{t('loadingReplies')}</p>
              </div>
            ) : inbox.length === 0 ? (
              <div className="text-center py-20 text-muted-token">
                <p>{t('noRepliesFound')}</p>
                <button
                  onClick={() => fetchInbox({ forceNetwork: true })}
                  className="mt-4 text-xs text-cyan-500 hover:underline"
                >
                  {t('inboxCheckAgain')}
                </button>
              </div>
            ) : sortedThreadKeys.length === 0 ? (
              <div className="text-center py-16 px-4 text-muted-token bg-[var(--bg-main)]/40 border border-subtle-token rounded-2xl space-y-3">
                <p className="text-sm font-medium text-secondary">{t('inboxAllHiddenDesc')}</p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {hiddenInLoadedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowHiddenInDrawer(true)}
                      className="px-3 py-1.5 rounded-xl bg-[rgb(var(--accent-color)/0.16)] hover:bg-[rgb(var(--accent-color)/0.25)] text-cyan-400 border border-[rgb(var(--accent-color)/0.4)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye size={14} />
                      <span>{t('inboxShowHiddenBtn').replace('{count}', String(hiddenInLoadedCount))}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fetchInbox({ forceNetwork: true })}
                    className="px-3 py-1.5 rounded-xl surface-card hover:surface-card-hover text-primary border border-token text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={14} />
                    <span>{t('readerNavRefresh')}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                {showHiddenInDrawer && hiddenInLoadedCount > 0 && (
                  <div className="flex items-center justify-between px-3 py-2 bg-[var(--bg-sidebar)]/80 border border-token rounded-xl text-xs">
                    <span className="text-muted-token">
                      {t('inboxShowHiddenBtn').replace('{count}', String(hiddenInLoadedCount))}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowHiddenInDrawer(false)}
                      className="text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
                    >
                      {t('inboxHideHiddenBtn')}
                    </button>
                  </div>
                )}
                {sortedThreadKeys.map((threadKey) => {
                  const threadReplies = groupedMap[threadKey];
                  const sortedReplies = [...threadReplies].sort(
                    (a, b) => new Date(a.created).getTime() - new Date(b.created).getTime()
                  );
                  const firstReply = sortedReplies[0];
                  const isThreadExpanded = expandedInboxThreads.has(threadKey);
                  const visibleReplies = isThreadExpanded
                    ? sortedReplies
                    : [sortedReplies[sortedReplies.length - 1]];
                  const hiddenCount = sortedReplies.length - visibleReplies.length;

                  return (
                    <div
                      key={threadKey}
                      className="p-4 bg-[var(--bg-main)]/40 border border-token rounded-2xl space-y-4 relative group/thread hover:border-[var(--border-focus)] transition-colors"
                    >
                      <ReaderInboxThreadContext
                        threadKey={threadKey}
                        threadReplies={threadReplies}
                        firstReply={firstReply}
                        parentContext={parentContext}
                        fetchParentContext={fetchParentContext}
                        setHiddenReplies={setHiddenReplies}
                        hiddenCount={hiddenCount}
                        isThreadExpanded={isThreadExpanded}
                        totalRepliesCount={sortedReplies.length}
                        setExpandedInboxThreads={setExpandedInboxThreads}
                        t={t}
                      />

                      <div className="space-y-3">
                        {visibleReplies.map((reply) => (
                          <ReaderInboxReplyCard
                            key={reply.permlink}
                            reply={reply}
                            currentUser={currentUser}
                            respondedReplies={respondedReplies}
                            expandedReplies={expandedReplies}
                            setExpandedReplies={setExpandedReplies}
                            setHiddenReplies={setHiddenReplies}
                            renderContent={renderContent}
                            onImageClick={handleInboxImageClick}
                            threads={threads}
                            loadingThreads={loadingThreads}
                            fetchThread={fetchThread}
                            editingReply={editingReply}
                            setEditingReply={setEditingReply}
                            onUploadImage={onUploadImage}
                            handleLocalComment={handleLocalComment}
                            config={config}
                            revealedImages={revealedImages}
                            setRevealedImages={setRevealedImages}
                            showMyReplies={showMyReplies}
                            setShowMyReplies={setShowMyReplies}
                            handleLocalVote={handleLocalVote}
                            voteWeight={voteWeight}
                            replyingTo={replyingTo}
                            setReplyingTo={setReplyingTo}
                            floatingCommentBody={floatingCommentBody}
                            setFloatingCommentBody={setFloatingCommentBody}
                            t={t}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </>
            )}

            {inbox.length >= inboxLimit && (
              <div className="p-4 pt-0">
                <button
                  onClick={() => fetchInbox({ forceNetwork: true, loadMore: true })}
                  disabled={loadingInbox}
                  className="w-full py-3 surface-card hover:surface-card-hover border border-subtle-token rounded-xl text-muted-token text-[10px] font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loadingInbox ? (
                    <RefreshCw size={16} className="animate-spin" />
                  ) : (
                    <ChevronDown size={18} />
                  )}
                  {loadingInbox
                    ? 'Loading...'
                    : `Load More (Current: ${inbox.length})`}
                </button>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});

ReaderInboxDrawer.displayName = 'ReaderInboxDrawer';
export default ReaderInboxDrawer;
