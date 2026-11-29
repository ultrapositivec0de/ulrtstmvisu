import React from 'react';
import { Hash, Layers, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { parseTagsInput } from '../../../hooks/reader/useReaderFeedData';

interface ReaderSettingsExitBarProps {
  targetExitTag: string;
  setTargetExitTag: (tag: string) => void;
  normalizedFavTags: string[];
  favCoreJoined: string;
  exitHintText: string;
  onApplyAndExit: () => void;
  t: (key: any) => string;
}

export const ReaderSettingsExitBar: React.FC<ReaderSettingsExitBarProps> = ({
  targetExitTag,
  setTargetExitTag,
  normalizedFavTags,
  favCoreJoined,
  exitHintText,
  onApplyAndExit,
  t,
}) => {
  return (
    <div className="p-4 bg-[var(--bg-main)]/70 border-t border-token space-y-3">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-semibold text-secondary flex items-center gap-1.5">
            <Hash size={14} className="text-cyan-400" />
            <span>{t('settingsTargetFeedTag')}</span>
          </span>
          {targetExitTag.trim() && (
            <button
              type="button"
              onClick={() => setTargetExitTag('')}
              className="min-h-[36px] px-3 py-1 rounded-lg surface-card hover:surface-card-hover border border-token text-xs font-medium text-secondary hover:text-red-300 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <X size={13} />
              <span>{t('resetActiveTag')}</span>
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={targetExitTag}
            onChange={(e) => setTargetExitTag(e.target.value)}
            placeholder={t('tagSearchPlaceholder')}
            className="flex-1 min-h-[44px] surface-input border rounded-xl px-3.5 py-2 text-xs placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-focus)]"
          />
        </div>

        {normalizedFavTags.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {normalizedFavTags.length > 1 && (
              <button
                type="button"
                onClick={() => setTargetExitTag(favCoreJoined)}
                className={cn(
                  'min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-semibold border shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap',
                  parseTagsInput(targetExitTag).join(' ') === favCoreJoined
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                    : 'surface-sidebar text-amber-300/90 border-amber-500/30 hover:bg-amber-500/15',
                )}
              >
                <Layers size={13} />
                <span>{t('loadAllFavoriteTags')}</span>
              </button>
            )}
            {normalizedFavTags.map((tag) => {
              const isSelected = parseTagsInput(targetExitTag).join(' ') === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setTargetExitTag(tag)}
                  className={cn(
                    'min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium border shrink-0 transition-colors cursor-pointer whitespace-nowrap',
                    isSelected
                      ? 'bg-[rgb(var(--accent-color)/0.16)] text-cyan-400 border-[rgb(var(--accent-color)/0.5)]'
                      : 'surface-sidebar text-secondary border-token hover:border-[var(--border-focus)]',
                  )}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-subtle-token">
        <p className="text-xs text-muted-token">
          {exitHintText}
        </p>
        <button
          type="button"
          onClick={onApplyAndExit}
          className="min-h-[44px] px-6 py-2.5 bg-cyan-600 hover:bg-cyan-500 rounded-xl font-bold text-sm text-on-accent transition-all shadow-lg active:scale-95 cursor-pointer shrink-0 whitespace-nowrap"
        >
          {t('applyAndGoToFeed')}
        </button>
      </div>
    </div>
  );
};
