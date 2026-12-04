import React, { useEffect, useState } from 'react';
import { Activity, ArrowRightLeft, Check, ChevronDown, RefreshCw } from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  STEEM_NODES_LIST,
  useNodeHealthStore,
  formatNodeLabel,
} from '../../../store/nodeHealthStore';
import { probeNodes, setActiveNode } from '../../../lib/steem';

interface PublishNodeStatusSectionProps {
  isOpen: boolean;
  t: (key: any) => string;
}

const PROBE_FRESHNESS_MS = 20_000;

export const PublishNodeStatusSection: React.FC<PublishNodeStatusSectionProps> = ({
  isOpen,
  t,
}) => {
  const [expanded, setExpanded] = useState(false);

  const activeNode = useNodeHealthStore((s) => s.activeNode);
  const nodes = useNodeHealthStore((s) => s.nodes);
  const isProbing = useNodeHealthStore((s) => s.isProbing);
  const failoverEvents = useNodeHealthStore((s) => s.failoverEvents);

  useEffect(() => {
    if (!isOpen) return;
    const state = useNodeHealthStore.getState();
    const isStale = !state.lastProbeAt || Date.now() - state.lastProbeAt > PROBE_FRESHNESS_MS;
    if (!state.isProbing && isStale) {
      void probeNodes(true);
    }
  }, [isOpen]);

  const currentEntry = nodes[activeNode];
  const status = currentEntry?.status || 'unknown';
  const latencyLabel =
    currentEntry?.latencyMs != null ? `${currentEntry.latencyMs}ms` : '--';

  const statusDotClass = isProbing
    ? 'bg-sky-400 animate-pulse'
    : status === 'ok'
      ? 'bg-emerald-400'
      : status === 'slow'
        ? 'bg-amber-400'
        : status === 'down'
          ? 'bg-rose-400'
          : 'bg-[var(--text-muted)]';

  const handleSelectNode = (nodeUrl: string) => {
    setActiveNode(nodeUrl, true);
    void probeNodes(true);
  };

  return (
    <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)]/40 overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
          aria-expanded={expanded}
        >
          <span className={cn('w-2 h-2 rounded-full shrink-0', statusDotClass)} />
          <Activity size={14} className="text-[var(--accent)] shrink-0" />
          <span className="text-[11px] font-bold text-[var(--text-main)] truncate">
            {t('rpcNodeHealthTitle')}:
          </span>
          <span className="text-[11px] font-mono text-cyan-400 truncate">
            {formatNodeLabel(activeNode)}
          </span>
          <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
            ({isProbing ? '...' : latencyLabel})
          </span>
          <ChevronDown
            size={13}
            className={cn(
              'text-[var(--text-muted)] group-hover:text-[var(--text-main)] transition-transform ml-auto shrink-0',
              expanded && 'rotate-180'
            )}
          />
        </button>

        <button
          type="button"
          disabled={isProbing}
          onClick={() => void probeNodes(true)}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-[var(--bg-main)]/50 hover:bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--accent)] disabled:opacity-50 cursor-pointer transition-colors shrink-0"
          title={t('rpcProbeBtn')}
        >
          <RefreshCw size={11} className={cn(isProbing && 'animate-spin')} />
          <span className="hidden sm:inline">{t('rpcProbeBtn')}</span>
        </button>
      </div>

      {expanded && (
        <div className="px-3 pb-3 pt-2 border-t border-[var(--border-color)] space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
            {STEEM_NODES_LIST.map((nodeUrl) => {
              const entry = nodes[nodeUrl];
              const isSelected = activeNode === nodeUrl;
              const entryStatus = entry?.status || 'unknown';
              const dotColor =
                entryStatus === 'ok'
                  ? 'bg-emerald-400'
                  : entryStatus === 'slow'
                    ? 'bg-amber-400'
                    : entryStatus === 'down'
                      ? 'bg-rose-400'
                      : 'bg-[var(--text-muted)]';

              return (
                <button
                  key={nodeUrl}
                  type="button"
                  onClick={() => handleSelectNode(nodeUrl)}
                  className={cn(
                    'flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-left transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-[rgb(var(--accent-color)/0.14)] border-[rgb(var(--accent-color)/0.5)] text-[var(--text-main)]'
                      : 'bg-[var(--bg-main)]/40 border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)]'
                  )}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={cn('w-2 h-2 rounded-full shrink-0', dotColor)} />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold truncate flex items-center gap-1">
                        <span>{formatNodeLabel(nodeUrl)}</span>
                        {isSelected && <Check size={11} className="text-[var(--accent)] shrink-0" />}
                      </div>
                      {entryStatus === 'down' && entry?.lastError && (
                        <div className="text-[9px] font-mono text-rose-400 truncate">
                          {entry.lastError}
                        </div>
                      )}
                    </div>
                  </div>

                  <span
                    className={cn(
                      'text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md border shrink-0 tabular-nums',
                      entryStatus === 'ok'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : entryStatus === 'slow'
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          : entryStatus === 'down'
                            ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                            : 'bg-[var(--bg-main)]/50 text-[var(--text-muted)] border-[var(--border-color)]'
                    )}
                  >
                    {entryStatus === 'down'
                      ? t('rpcStatusOffline')
                      : entry?.latencyMs != null
                        ? `${entry.latencyMs}ms`
                        : '...'}
                  </span>
                </button>
              );
            })}
          </div>

          {failoverEvents.length > 0 && (
            <div className="pt-1.5 border-t border-[var(--border-color)] space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                <ArrowRightLeft size={11} />
                <span>{t('rpcRecentFailovers')}</span>
              </div>
              <div className="space-y-1 max-h-20 overflow-y-auto custom-scrollbar">
                {failoverEvents.slice(0, 3).map((ev) => (
                  <div
                    key={ev.id}
                    className="text-[10px] text-[var(--text-muted)] bg-[var(--bg-main)]/40 border border-[var(--border-color)] rounded-lg px-2 py-1 flex items-center justify-between gap-2"
                  >
                    <span className="truncate font-mono">
                      {formatNodeLabel(ev.fromNode)} → {formatNodeLabel(ev.toNode)}
                    </span>
                    <span className="opacity-75 shrink-0">
                      {new Date(ev.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
