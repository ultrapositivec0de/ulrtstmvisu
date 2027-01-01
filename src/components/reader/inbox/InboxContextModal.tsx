import React, { useState, useEffect } from 'react';
import { ExternalLink, RefreshCw, ThumbsUp, MessageSquare, GitBranch } from 'lucide-react';
import { BaseModal } from '../../modals/BaseModal';
import { SteemPost } from '../../../types';
import { useTranslation } from '../../../hooks/useTranslation';
import { useReaderStore } from '../../../store/readerStore';
import { useReaderActionsContext } from '../../../context/readerActionsContextCore';
import { ReplyBox } from '../ReplyBox';
import { buildAncestorChain, makeNodeKey } from '../../../utils/reader/inboxTree';
import { cn } from '../../../lib/utils';

interface InboxContextModalProps {
  target: SteemPost | null;
  onClose: () => void;
}

export const InboxContextModal: React.FC<InboxContextModalProps> = ({ target, onClose }) => {
  const { t } = useTranslation();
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
    parentContext,
    discussionNodes,
    fetchParentContext,
    fetchDiscussion,
    loadingDiscussions,
    jumpToFeedComment,
  } = inboxHook;

  const [replyOpen, setReplyOpen] = useState(false);
  const [replyDraft, setReplyDraft] = useState('');

  useEffect(() => {
    setReplyOpen(false);
    setReplyDraft('');
    if (!target) return;
    const ext = target as SteemPost & { root_author?: string; root_permlink?: string };
    if (ext.root_author && ext.root_permlink) {
      fetchDiscussion?.(ext.root_author, ext.root_permlink);
    } else if (target.parent_author && target.parent_permlink) {
      fetchParentContext(target.parent_author, target.parent_permlink);
    }
  }, [target?.author, target?.permlink]);

  if (!target) return null;

  const ext = target as SteemPost & { root_author?: string; root_permlink?: string };
  const rootKey =
    ext.root_author && ext.root_permlink
      ? makeNodeKey(ext.root_author, ext.root_permlink)
      : '';
  const isLoadingChain = Boolean(rootKey && loadingDiscussions?.has(rootKey));
  const chain = buildAncestorChain(
    target.parent_author,
    target.parent_permlink,
    parentContext,
    discussionNodes || {},
  );
  const isVoted = Boolean(
    currentUser && (target.active_votes || []).some((v) => v.voter === currentUser),
  );

  return (
    <BaseModal
      isOpen={Boolean(target)}
      onClose={onClose}
      size="lg"
      title={t('contextModalTitle')}
      subtitle={`@${target.author} • ${new Date(target.created + 'Z').toLocaleString()}`}
      icon={GitBranch}
      headerRight={
        <button
          type="button"
          onClick={() => {
            jumpToFeedComment?.({
              author: ext.root_author || target.parent_author || target.author,
              permlink: ext.root_permlink || target.parent_permlink || target.permlink,
              commentAuthor: target.author,
              commentPermlink: target.permlink,
            });
            onClose();
          }}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-main)] border border-[var(--border-color)] text-xs font-semibold text-[var(--accent-hex)] hover:border-[var(--accent-hex)]/50 cursor-pointer"
        >
          <ExternalLink size={14} />
          <span className="hidden sm:inline">{t('goToCommentInFeed')}</span>
        </button>
      }
    >
      <div className="space-y-4">
        {isLoadingChain && (
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <RefreshCw size={14} className="animate-spin text-[var(--accent-hex)]" />
            <span>{t('contextLoading')}</span>
          </div>
        )}

        {chain.length > 0 && (
          <div className="space-y-2 border-l-2 border-[var(--border-color)] pl-3">
            {chain.map((item) => (
              <div
                key={makeNodeKey(item.author, item.permlink)}
                className="p-3 rounded-xl bg-[var(--bg-main)]/60 border border-[var(--border-color)] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[var(--accent-hex)]">@{item.author}</span>
                  <span className="text-[var(--text-muted)]">
                    {new Date(item.created + 'Z').toLocaleString()}
                  </span>
                </div>
                {item.title && (
                  <h4 className="text-sm font-bold text-[var(--text-main)]">{item.title}</h4>
                )}
                <div
                  className="markdown-body text-xs text-[var(--text-main)]/90 max-h-48 overflow-y-auto custom-scrollbar"
                  dangerouslySetInnerHTML={{
                    __html: renderContent(item.body, item.permlink),
                  }}
                />
              </div>
            ))}
          </div>
        )}

        <div className="p-4 rounded-xl bg-[var(--bg-card)] border-2 border-[var(--accent-hex)]/40 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[var(--accent-hex)]">@{target.author}</span>
            <span className="text-[var(--text-muted)]">
              {new Date(target.created + 'Z').toLocaleString()}
            </span>
          </div>
          <div
            className="markdown-body text-sm text-[var(--text-main)]"
            dangerouslySetInnerHTML={{
              __html: renderContent(target.body, target.permlink),
            }}
          />

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-color)]">
            <button
              type="button"
              onClick={() => handleLocalVote(target.author, target.permlink, voteWeight)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-lg border border-[var(--border-color)] text-xs font-medium cursor-pointer',
                isVoted
                  ? 'text-[var(--accent-hex)] border-[var(--accent-hex)]/40 bg-[var(--accent-hex)]/10'
                  : 'text-[var(--text-muted)] hover:text-[var(--accent-hex)]',
              )}
            >
              <ThumbsUp size={14} className={cn(isVoted && 'fill-[var(--accent-hex)]/20')} />
              <span>{(target.active_votes || []).length}</span>
            </button>
            <button
              type="button"
              onClick={() => setReplyOpen((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] sm:min-h-0 rounded-lg border border-[var(--border-color)] text-xs font-medium text-[var(--text-muted)] hover:text-green-400 cursor-pointer"
            >
              <MessageSquare size={14} />
              <span>{t('reply')}</span>
            </button>
          </div>

          {replyOpen && (
            <ReplyBox
              draftKey={`inbox-modal-reply-${target.permlink}`}
              value={replyDraft}
              onChange={setReplyDraft}
              onUploadImage={onUploadImage}
              renderPreview={(b) => renderContent(b, target.permlink)}
              placeholder={t('replyToAuthorPlaceholder').replace('{author}', target.author)}
              onSend={async (body) => {
                await handleLocalComment(target.author, target.permlink, body);
                setReplyDraft('');
                setReplyOpen(false);
              }}
              onCancel={() => setReplyOpen(false)}
            />
          )}
        </div>
      </div>
    </BaseModal>
  );
};
