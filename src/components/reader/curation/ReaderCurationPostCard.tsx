import React from 'react';
import {
  Zap,
  Share2,
  Image as ImageIcon,
  FileText,
  Link as LinkIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../../lib/utils';
import { SteemPost } from '../../../types';
import { getWordCounts } from '../../../utils/postFormatting';
import { resolveCanonicalImgFromElement } from '../../../services/imageCacheDb';
import { useLightboxStore } from '../../../store/lightboxStore';
import { useReaderStore } from '../../../store/readerStore';
import { useTranslation } from '../../../hooks/useTranslation';
import { useReaderActionsContext } from '../../../context/readerActionsContextCore';
import { useUpvoteEstimate } from '../../../hooks/reader/useUpvoteEstimate';
import { formatUsdVoteValue, formatSteemVoteValue } from '../../../services/steem/voteCalculatorService';

interface ReaderCurationPostCardProps {
  post: SteemPost;
}

export const ReaderCurationPostCard: React.FC<ReaderCurationPostCardProps> = ({ post }) => {
  const { t } = useTranslation();
  const postKey = `${post.author}/${post.permlink}`;

  const voteWeight = useReaderStore((s) => s.voteWeight);
  const loadImagesConfig = useReaderStore((s) => s.config.loadImages !== false);
  const isImageRevealed = useReaderStore((s) => s.revealedImages.has(post.permlink));
  const revealImage = useReaderStore((s) => s.revealImage);
  const isExpanded = useReaderStore((s) => s.expandedPosts.has(postKey));
  const setExpandedPosts = useReaderStore((s) => s.setExpandedPosts);
  const openProfile = useReaderStore((s) => s.openProfile);

  const {
    currentUser,
    renderContent,
    interactionHook,
    curationHook,
  } = useReaderActionsContext();
  const { handleMouseUp } = interactionHook;
  const {
    selectedForVote,
    setSelectedForVote,
    customWeights,
    setCustomWeights,
    individualComments,
    setIndividualComments,
  } = curationHook;

  const isSelected = selectedForVote.has(post.permlink);
  const weight = customWeights[post.permlink] || voteWeight;
  const counts = getWordCounts(post.body);
  const voteEstimate = useUpvoteEstimate(currentUser, weight);

  const toggleSelection = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedForVote((prev) => {
      const next = new Set(prev);
      if (next.has(post.permlink)) next.delete(post.permlink);
      else next.add(post.permlink);
      return next;
    });
  };

  return (
    <motion.div
      key={postKey}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      onClick={() => toggleSelection()}
      onMouseUp={(e) => handleMouseUp(post, e)}
      className={cn(
        'surface-sidebar border rounded-2xl p-4 flex flex-col gap-4 transition-all duration-300 group cursor-pointer relative',
        isSelected
          ? 'border-green-500 ring-2 ring-green-500/20 bg-green-500/5 shadow-2xl'
          : 'border-token hover:border-[var(--border-focus)] shadow-lg',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'size-6 rounded-full border-2 flex items-center justify-center transition-all',
              isSelected ? 'bg-green-500 border-green-500 text-black' : 'border-token',
            )}
          >
            {isSelected && <Zap size={18} fill="currentColor" />}
          </div>
          <div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openProfile(post.author);
              }}
              className="pointer-events-auto text-purple-400 hover:underline font-bold block leading-none text-left cursor-pointer"
              title={t('profileOpenAuthorTitle')}
            >
              @{post.author}
            </button>
            <span className="text-[10px] text-muted-token">
              {new Date(post.created + 'Z').toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                day: '2-digit',
                month: 'short',
              })}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap shrink-0 items-center gap-1 pointer-events-auto">
          <div
            className="flex items-center gap-1 bg-[var(--bg-card)]/50 border border-subtle-token px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
            title={`${counts.clean} ${t('cleanWords')}, ${counts.dirty} ${t('dirtyWords')}`}
          >
            <FileText size={14} className="text-muted-token" />
            <span className={counts.clean > 50 ? 'text-green-500' : 'text-yellow-500'}>
              {counts.clean}
            </span>
            <span className="text-muted-token">/</span>
            <span className="text-muted-token">{counts.dirty}</span>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigator.clipboard.writeText(`https://steemit.com/@${post.author}/${post.permlink}`);
            }}
            className="p-1.5 hover:surface-card rounded-lg text-muted-token hover:text-cyan-400 transition-colors"
            title={t('copyLink')}
          >
            <Share2 size={16} />
          </button>
          <a
            href={`https://steemit.com${post.url}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="p-1.5 hover:surface-card rounded-lg text-muted-token hover:text-cyan-500 transition-colors flex-shrink-0"
          >
            <LinkIcon size={16} />
          </a>
        </div>
      </div>

      <div className="space-y-2 relative pointer-events-auto min-w-0 max-w-full">
        <div
          onClick={(e) => {
            const target = e.target as HTMLElement;
            if (target && target.tagName === 'IMG') {
              e.stopPropagation();
              const imgEl = target as HTMLImageElement;
              const canonical = resolveCanonicalImgFromElement(imgEl);
              if (canonical) {
                useLightboxStore.getState().openLightbox(canonical, imgEl.alt || '');
              }
              return;
            }
            if (target && target.closest('summary, details, a, button')) {
              e.stopPropagation();
              return;
            }
            if (!isSelected) toggleSelection(e);
          }}
          className={cn(
            'text-sm text-secondary bg-[var(--bg-main)]/50 p-4 rounded-xl transition-all relative custom-scrollbar min-w-0 max-w-full overflow-x-hidden',
            isExpanded ? 'max-h-[500px] overflow-y-auto' : 'max-h-[120px] overflow-hidden',
          )}
        >
          <div
            className="markdown-body opacity-90 text-[13px] leading-relaxed min-w-0 max-w-full [&_img]:cursor-zoom-in"
            dangerouslySetInnerHTML={{
              __html: renderContent(post.body, post.permlink),
            }}
          />
          {!loadImagesConfig && !isImageRevealed && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                revealImage(post.permlink);
              }}
              className="mt-2 flex items-center gap-2 px-3 py-1 surface-sidebar hover:surface-card rounded text-[10px] text-cyan-400 font-bold transition-all border border-cyan-500/10"
            >
              <ImageIcon size={16} /> {t('showPhoto')}
            </button>
          )}
          {!isExpanded && post.body.length > 200 && (
            <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-[var(--bg-main)] to-transparent pointer-events-none" />
          )}
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setExpandedPosts((prev) => {
              const next = new Set(prev);
              if (next.has(postKey)) next.delete(postKey);
              else next.add(postKey);
              return next;
            });
          }}
          className="w-full py-1 text-[10px] font-bold text-muted-token hover:text-purple-400 uppercase tracking-widest text-center"
        >
          {isExpanded ? t('collapse') : t('expandContent')}
        </button>
      </div>

      <div
        className="flex flex-col gap-3 pt-3 border-t border-token mt-auto pointer-events-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {isSelected && (
          <div className="space-y-1.5 animate-in slide-in-from-top-2 duration-200">
            <label className="text-[9px] font-bold text-purple-400/70 uppercase flex justify-between">
              <span>{t('individualCommentOptional')}</span>
              {individualComments[post.permlink] && (
                <button
                  onClick={() =>
                    setIndividualComments((prev) => {
                      const n = { ...prev };
                      delete n[post.permlink];
                      return n;
                    })
                  }
                  className="text-red-400 hover:text-red-300"
                >
                  Clear
                </button>
              )}
            </label>
            <textarea
              className="w-full surface-input border rounded-lg p-2 text-[11px] outline-none focus:ring-1 focus:ring-purple-500 custom-scrollbar min-h-[60px]"
              id={`curation-comment-${post.permlink}`}
              placeholder={t('customCommentPlaceholder')}
              value={individualComments[post.permlink] || ''}
              onChange={(e) =>
                setIndividualComments((prev) => ({
                  ...prev,
                  [post.permlink]: e.target.value,
                }))
              }
            />
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold text-muted-token uppercase">{t('weight')}</span>
          <div className="flex items-center gap-2 font-mono tabular-nums">
            {voteEstimate && (
              <span
                className="text-[11px] font-bold text-emerald-400"
                title={`${t('voteEstimateLabel')}: ${formatUsdVoteValue(voteEstimate.usdValue)} (${formatSteemVoteValue(voteEstimate.steemValue)} STEEM)`}
              >
                {formatUsdVoteValue(voteEstimate.usdValue)} · {formatSteemVoteValue(voteEstimate.steemValue)} S
              </span>
            )}
            <span className="text-xs font-bold text-green-400">
              {(weight / 100).toFixed(0)}%
            </span>
          </div>
        </div>
        <input
          type="range"
          min="100"
          max="10000"
          step="100"
          value={weight}
          onChange={(e) =>
            setCustomWeights((prev) => ({
              ...prev,
              [post.permlink]: parseInt(e.target.value, 10),
            }))
          }
          className="w-full accent-green-500 h-1 surface-card rounded-full appearance-none cursor-pointer"
        />
      </div>
    </motion.div>
  );
};
