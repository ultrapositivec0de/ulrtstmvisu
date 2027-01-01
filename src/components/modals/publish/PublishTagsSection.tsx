import React from 'react';
import { Info, LayoutGrid, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { getModalPreloadHandlers, loadTagGroupsModal, loadTagPresetsModal } from '../modalLoaders';

export interface PublishTagsSectionProps {
  pubTags: string;
  setPubTags: React.Dispatch<React.SetStateAction<string>> | ((tags: string) => void);
  setActiveModal: (modal: any) => void;
  quickTags: string[];
  isEditingQuickTags: boolean;
  setIsEditingQuickTags: React.Dispatch<React.SetStateAction<boolean>>;
  handleAddQuickTag: () => Promise<void>;
  handleRemoveQuickTag: (tag: string) => void;
  suggestions: string[];
  pinTag: (tag: string) => void;
  t: (key: any) => string;
}

export const PublishTagsSection: React.FC<PublishTagsSectionProps> = ({
  pubTags,
  setPubTags,
  setActiveModal,
  quickTags,
  isEditingQuickTags,
  setIsEditingQuickTags,
  handleAddQuickTag,
  handleRemoveQuickTag,
  suggestions,
  pinTag,
  t,
}) => {
  const tagsList = (pubTags || '').split(/\s+/).filter(Boolean);

  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <div className="flex gap-2 items-center">
          <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase block">{t('tags')}</label>
          <span className={cn(
            "text-[9px] font-extrabold px-1.5 py-0.5 rounded-full select-none border transition-colors",
            tagsList.length > 8
              ? "bg-red-500/10 text-red-400 border-red-500/15"
              : "bg-cyan-500/10 text-cyan-400 border-cyan-500/15"
          )}>
            {tagsList.length}/8
          </span>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            {...getModalPreloadHandlers(loadTagPresetsModal)}
            onClick={() => setActiveModal('tagPresets')}
            className="text-[10px] text-cyan-400 hover:text-cyan-300 font-bold transition-colors flex items-center gap-1 cursor-pointer"
          >
            <LayoutGrid size={13} /> {t('communities')}
          </button>
          <button
            type="button"
            {...getModalPreloadHandlers(loadTagGroupsModal)}
            onClick={() => setActiveModal('tagGroups')}
            className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-main)] font-bold transition-colors cursor-pointer"
          >
            + {t('tagGroups')}
          </button>
        </div>
      </div>

      <input
        type="text"
        value={pubTags || ''}
        onChange={e => {
          let val = e.target.value.toLowerCase().replace(/,/g, ' ');
          val = val.replace(/[^a-z0-9\s-]/g, '');
          val = val.replace(/\s+/g, ' ');
          const sanitizedWords = val.split(' ').map(word => word.replace(/^[0-9-]+/, ''));
          const hasTrailingSpace = e.target.value.endsWith(' ');
          setPubTags(sanitizedWords.join(' ') + (hasTrailingSpace && val.trim() ? ' ' : ''));
        }}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault();
            const trimmed = (pubTags || '').trim();
            if (trimmed) setPubTags(trimmed + ' ');
          }
        }}
        className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-main)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm outline-none focus:ring-1 focus:ring-cyan-500 transition-all font-mono"
        placeholder={t('tagsPlaceholder')}
      />

      {tagsList.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2 bg-[var(--bg-main)]/30 p-2 rounded-xl border border-[var(--border-color)]/50">
          {tagsList.map((tag, idx) => {
            const isFirst = idx === 0;
            const isTooMany = idx >= 8;
            return (
              <span
                key={`curr-tag-chip-${tag}-${idx}`}
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-mono border select-none transition-colors",
                  isFirst
                    ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400 font-semibold"
                    : isTooMany
                      ? "bg-red-500/10 border-red-500/25 text-red-400"
                      : "bg-[var(--accent-hex)]/10 border-[var(--accent-hex)]/25 text-[var(--accent-hex)]"
                )}
              >
                <span>#{tag}</span>
                {isFirst && (
                  <span className="text-[8px] bg-emerald-500/20 text-emerald-300 px-1 rounded-sm uppercase tracking-wider scale-90 origin-left">
                    {t('mainTagBadge')}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const updated = tagsList.filter((_, i) => i !== idx);
                    setPubTags(updated.join(' ') + (updated.length > 0 ? ' ' : ''));
                  }}
                  className={cn(
                    "hover:text-[var(--text-main)] transition-colors p-0.5 rounded-full cursor-pointer",
                    isFirst ? "text-emerald-400/70 hover:bg-emerald-500/20" : "text-[var(--accent-hex)]/70 hover:bg-[var(--accent-hex)]/20"
                  )}
                  title={t('removeTagTitle')}
                >
                  <X size={10} />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Quick Selection bar */}
      <div className="space-y-1.5 mt-2.5">
        <div className="flex justify-between items-center select-none">
          <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">{t('quickSelectionLabel')}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleAddQuickTag}
              className="text-[9px] text-cyan-400 hover:text-cyan-300 font-extrabold flex items-center gap-0.5 cursor-pointer bg-cyan-500/5 hover:bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/10"
            >
              + {t('addTagBtn')}
            </button>
            <button
              type="button"
              onClick={() => setIsEditingQuickTags(!isEditingQuickTags)}
              className={cn(
                "text-[9px] font-extrabold flex items-center gap-0.5 cursor-pointer px-2 py-0.5 rounded-full border transition-all",
                isEditingQuickTags
                  ? "bg-amber-500/10 text-amber-400 border-amber-500/10"
                  : "bg-[var(--bg-card)] text-[var(--text-muted)] border-[var(--border-color)] hover:border-[var(--border-focus)] hover:text-[var(--text-main)]"
              )}
            >
              {isEditingQuickTags ? t('done') : t('editQuickTagsBtn')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {quickTags.map((tag, idx) => {
            const isSelected = tagsList.includes(tag);
            return (
              <div key={`pub-custom-tag-${tag}-${idx}`} className="relative flex items-center shrink-0">
                <button
                  type="button"
                  disabled={isEditingQuickTags}
                  onClick={() => {
                    if (isSelected) {
                      setPubTags(tagsList.filter(item => item !== tag).join(' ') + ' ');
                    } else {
                      setPubTags([...tagsList, tag].join(' ') + ' ');
                    }
                  }}
                  className={cn(
                    "text-[10px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer flex items-center gap-1 font-mono",
                    isSelected
                      ? "bg-[var(--accent-hex)] border-[var(--accent-hex)] text-on-accent shadow-xs font-semibold"
                      : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:border-[var(--border-focus)] hover:text-[var(--text-main)]"
                  )}
                >
                  #{tag}
                </button>
                {isEditingQuickTags && (
                  <button
                    type="button"
                    onClick={() => handleRemoveQuickTag(tag)}
                    className="absolute -top-1.5 -right-1.5 bg-red-500 hover:bg-red-400 text-white rounded-full p-0.5 shadow-sm border border-[var(--bg-sidebar)] cursor-pointer transition-colors"
                  >
                    <X size={8} />
                  </button>
                )}
              </div>
            );
          })}
          {quickTags.length === 0 && (
            <p className="text-[10px] text-[var(--text-muted)] italic py-1">{t('quickAddBarEmpty')}</p>
          )}
        </div>
      </div>

      {/* Suggestions bar */}
      {suggestions.length > 0 && (
        <div className="space-y-1.5 mt-2.5 pt-2 border-t border-[var(--border-color)]/40">
          <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block">
            {t('tagSuggestionsLabel')}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((tag, idx) => (
              <div key={`pub-suggest-tag-${tag}-${idx}`} className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!tagsList.includes(tag)) {
                      setPubTags([...tagsList, tag].join(' ') + ' ');
                    }
                  }}
                  className="text-[10px] px-2.5 py-1 rounded-l-full border-y border-l bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-focus)] font-mono cursor-pointer h-7 flex items-center"
                >
                  #{tag}
                </button>
                <button
                  type="button"
                  onClick={() => pinTag(tag)}
                  className="px-2 rounded-r-full border-y border-r bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-amber-400 cursor-pointer flex items-center justify-center text-[10px] font-bold h-7"
                  title={t('pinTagQuickSelect')}
                >
                  +
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tagsList.length > 8 && (
        <p className="text-[10px] font-semibold text-red-400 bg-red-500/5 p-2 rounded-lg border border-red-500/10 mt-2 flex items-center gap-1.5 select-none leading-relaxed">
          <Info size={12} className="shrink-0" />
          {t('preflightTagsTooMany').replace('{count}', String(tagsList.length))}
        </p>
      )}
    </div>
  );
};
