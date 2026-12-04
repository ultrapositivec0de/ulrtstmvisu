import React from 'react';
import {
  Zap,
  CheckCheck,
  AlertTriangle,
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../../lib/utils';
import { SteemPost } from '../../../types';
import { useUpvoteEstimate } from '../../../hooks/reader/useUpvoteEstimate';
import { formatUsdVoteValue, formatSteemVoteValue } from '../../../services/steem/voteCalculatorService';

interface ReaderCurationActionBarProps {
  currentUser?: string | null;
  voteWeight?: number;
  curationError: string | null;
  curationPosts: SteemPost[];
  curationColumns: number;
  setCurationColumns: React.Dispatch<React.SetStateAction<number>>;
  selectedForVote: Set<string>;
  setSelectedForVote: React.Dispatch<React.SetStateAction<Set<string>>>;
  batchVotingStatus: { active: boolean; current: number; total: number };
  fetchCurationFeed: (overrideTag?: string | React.MouseEvent) => Promise<void>;
  processBatchVotes: () => Promise<void>;
  t: (key: any) => string;
}

export const ReaderCurationActionBar: React.FC<ReaderCurationActionBarProps> = ({
  currentUser,
  voteWeight = 10000,
  curationError,
  curationPosts,
  curationColumns,
  setCurationColumns,
  selectedForVote,
  setSelectedForVote,
  batchVotingStatus,
  fetchCurationFeed,
  processBatchVotes,
  t,
}) => {
  const voteEstimate = useUpvoteEstimate(currentUser, voteWeight);
  return (
    <>
      {curationError && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-start gap-3"
        >
          <AlertTriangle className="text-red-500 shrink-0" size={18} />
          <div className="flex-1">
            <p className="text-sm font-bold text-red-400">{t('connectionError')}</p>
            <p className="text-xs text-red-500/80 mt-1">{curationError}</p>
            <button
              onClick={fetchCurationFeed}
              className="mt-2 text-xs font-bold text-white bg-red-600 hover:bg-red-500 px-3 py-1 rounded-lg transition-colors"
            >
              {t('tryAgain')}
            </button>
          </div>
        </motion.div>
      )}

      {curationPosts.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-[var(--bg-sidebar)]/80 p-4 rounded-xl border border-subtle-token backdrop-blur-md sticky top-0 z-20 shadow-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 surface-main p-1 rounded-lg border border-token mr-2">
              {[2, 3, 4].map((cols, idx) => (
                <button
                  key={`cur-cols-${cols}-${idx}`}
                  onClick={() => setCurationColumns(cols)}
                  className={cn(
                    'size-7 flex items-center justify-center rounded text-[10px] font-bold transition-all',
                    curationColumns === cols
                      ? 'bg-purple-600 text-white'
                      : 'text-muted-token hover:text-primary',
                  )}
                  title={`${cols} ${t('columns')}`}
                >
                  {cols}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                onClick={() => {
                  if (selectedForVote.size === curationPosts.length) {
                    setSelectedForVote(new Set());
                  } else {
                    setSelectedForVote(new Set(curationPosts.map((p) => p.permlink)));
                  }
                }}
                className="h-8 px-3 surface-card hover:surface-card-hover rounded-lg text-[10px] font-bold flex items-center gap-2 border border-token transition-colors"
              >
                <CheckCheck size={18} />
                {selectedForVote.size === curationPosts.length ? t('deselect') : t('select')}
              </button>

              <div className="flex items-center gap-1 ml-1 border-l border-token pl-2">
                <span className="text-[10px] font-bold text-muted-token uppercase mr-1 hidden sm:inline">
                  {t('byAge')}
                </span>
                {[1, 2, 3].map((days, idx) => (
                  <button
                    key={`cur-days-${days}-${idx}`}
                    onClick={() => {
                      const now = Date.now();
                      const limit = days * 24 * 60 * 60 * 1000;
                      const filtered = curationPosts.filter(
                        (p) => now - new Date(p.created + 'Z').getTime() <= limit,
                      );
                      setSelectedForVote(new Set(filtered.map((p) => p.permlink)));
                    }}
                    className="h-7 px-2 surface-sidebar hover:surface-card border border-token rounded text-[10px] font-bold text-muted-token hover:text-purple-400 transition-colors"
                  >
                    {days}d
                  </button>
                ))}
              </div>
            </div>

            <span className="text-[10px] text-muted-token font-mono ml-2 border-l border-token pl-3">
              {selectedForVote.size} / {curationPosts.length} {t('selected')}
            </span>

            {voteEstimate && (
              <span
                className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded-lg border border-token bg-[var(--bg-card)]/60 text-emerald-400"
                title={`${t('voteEstimateLabel')}: ${formatUsdVoteValue(voteEstimate.usdValue)} (${formatSteemVoteValue(voteEstimate.steemValue)} STEEM) • ${voteEstimate.effectiveSp.toFixed(0)} SP`}
              >
                {t('curationVpLabel')} {voteEstimate.votingPowerPct.toFixed(0)}% · {formatUsdVoteValue(voteEstimate.usdValue)}
              </span>
            )}
          </div>

          {batchVotingStatus.active ? (
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-end">
                <span className="text-[10px] font-bold text-purple-400 uppercase">
                  {t('batchProcessing')}
                </span>
                <span className="text-xs font-mono">
                  {batchVotingStatus.current} / {batchVotingStatus.total}
                </span>
              </div>
              <div className="w-32 h-1.5 surface-card rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-purple-500"
                  initial={{ width: 0 }}
                  animate={{
                    width: `${(batchVotingStatus.current / batchVotingStatus.total) * 100}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <button
              onClick={processBatchVotes}
              disabled={selectedForVote.size === 0}
              className="px-6 py-2 bg-green-600 hover:bg-green-500 text-white disabled:opacity-30 disabled:grayscale rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-green-500/20 active:scale-95"
            >
              <Zap size={18} />
              {t('voteAndReplySelected')}
            </button>
          )}
        </div>
      )}
    </>
  );
};
