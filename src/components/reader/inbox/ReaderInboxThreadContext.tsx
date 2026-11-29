import React from 'react';
import { GitBranch, X, ChevronDown, ChevronUp } from 'lucide-react';
import { SteemPost } from '../../../types';

interface ReaderInboxThreadContextProps {
  threadKey: string;
  threadReplies: SteemPost[];
  firstReply: SteemPost;
  parentContext: Record<string, SteemPost>;
  fetchParentContext: (author: string, permlink: string) => void;
  setHiddenReplies: React.Dispatch<React.SetStateAction<Set<string>>>;
  hiddenCount: number;
  isThreadExpanded: boolean;
  totalRepliesCount: number;
  setExpandedInboxThreads: React.Dispatch<React.SetStateAction<Set<string>>>;
  t: (key: any) => string;
}

export const ReaderInboxThreadContext: React.FC<ReaderInboxThreadContextProps> = ({
  threadKey,
  threadReplies,
  firstReply,
  parentContext,
  fetchParentContext,
  setHiddenReplies,
  hiddenCount,
  isThreadExpanded,
  totalRepliesCount,
  setExpandedInboxThreads,
  t,
}) => {
  const chains: React.ReactNode[] = [];
  let currentParentKey = threadKey;
  let currentParent = parentContext[currentParentKey];
  let depth = 0;

  while (currentParent && depth < 4) {
    const p = currentParent;
    const nextKey = `${p.parent_author}/${p.parent_permlink}`;

    chains.unshift(
      <div
        key={`${p.author}/${p.permlink}`}
        className="p-3 mb-2 bg-[var(--bg-sidebar)]/60 rounded-xl border border-subtle-token text-[11px] text-secondary italic"
      >
        <div className="flex justify-between items-center mb-1 text-[10px]">
          <span className="font-bold text-cyan-400">@{p.author}:</span>
          <div className="flex items-center gap-2">
            <span className="text-muted-token">
              {new Date(p.created + 'Z').toLocaleString()}
            </span>
            {p.parent_author && p.parent_author !== '' && (
              <button
                onClick={() => {
                  fetchParentContext(p.parent_author, p.parent_permlink);
                }}
                className="text-cyan-500 hover:text-cyan-400 underline font-semibold cursor-pointer"
              >
                {t('contextUp')}
              </button>
            )}
          </div>
        </div>
        <div className="line-clamp-3 text-muted-token font-sans">
          {p.body.replace(/[#*`>_-]/g, '').substring(0, 160)}
          {p.body.length > 160 ? '...' : ''}
        </div>
      </div>
    );

    if (!p.parent_author || p.parent_author === '') break;
    currentParentKey = nextKey;
    currentParent = parentContext[currentParentKey];
    depth++;
  }

  return (
    <>
      <div className="border-b border-subtle-token pb-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] uppercase tracking-wider font-bold text-muted-token flex items-center gap-1.5">
            <GitBranch size={12} className="text-cyan-500/80 rotate-180" />
            {t('threadDialog')} @{firstReply.parent_author}
          </span>

          <button
            onClick={() => {
              setHiddenReplies((prev) => {
                const next = new Set(prev);
                threadReplies.forEach((r) => next.add(r.permlink));
                return next;
              });
            }}
            className="text-[10px] text-muted-token hover:text-red-400 opacity-0 group-hover/thread:opacity-100 transition-opacity flex items-center gap-1"
            title={t('markThreadAsRead')}
          >
            <X size={14} /> {t('hideThread')}
          </button>
        </div>

        {chains.length === 0 ? (
          <div className="flex items-center justify-between text-[11px] text-muted-token p-2 bg-[var(--bg-sidebar)]/30 rounded-xl">
            <span>{t('contextLoading')}</span>
            <button
              onClick={() => {
                const [pa, pp] = threadKey.split('/');
                fetchParentContext(pa, pp);
              }}
              className="text-[10px] text-cyan-500 hover:underline"
            >
              {t('refreshContext')}
            </button>
          </div>
        ) : (
          <div className="space-y-1.5 border-l-2 border-token pl-3">
            {chains}
          </div>
        )}
      </div>

      {hiddenCount > 0 && (
        <button
          onClick={() => {
            setExpandedInboxThreads((prev) => {
              const next = new Set(prev);
              next.add(threadKey);
              return next;
            });
          }}
          className="w-full py-2 surface-sidebar hover:surface-card border border-token rounded-xl text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center justify-center gap-1.5 transition-colors"
        >
          <ChevronDown size={14} />
          {t('showMoreComments')} ({hiddenCount}) {t('inThisThread')}
        </button>
      )}

      {isThreadExpanded && totalRepliesCount > 1 && (
        <button
          onClick={() => {
            setExpandedInboxThreads((prev) => {
              const next = new Set(prev);
              next.delete(threadKey);
              return next;
            });
          }}
          className="w-full py-1 surface-sidebar hover:surface-card border border-token rounded-xl text-[11px] text-muted-token hover:text-primary flex items-center justify-center gap-1.5 transition-colors"
        >
          <ChevronUp size={14} />
          {t('collapseThread')}
        </button>
      )}
    </>
  );
};
