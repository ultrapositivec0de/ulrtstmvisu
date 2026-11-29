import React from 'react';
import { Eye, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAccessibilityStore } from '../../store/accessibilityStore';

export interface ReadabilityControlsProps {
  compact?: boolean;
  t: (key: any) => string;
}

export const ReadabilityControls: React.FC<ReadabilityControlsProps> = ({
  compact = false,
  t,
}) => {
  const {
    lineHeight,
    letterSpacing,
    wordSpacing,
    columnMeasure,
    softenPeakContrast,
    readingRulerEnabled,
    setLineHeight,
    setLetterSpacing,
    setWordSpacing,
    setColumnMeasure,
    setSoftenPeakContrast,
    setReadingRulerEnabled,
    resetReadability,
  } = useAccessibilityStore();

  return (
    <div className="space-y-4 p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <SlidersHorizontal size={16} className="text-[var(--accent)] shrink-0" />
          <div className="min-w-0">
            <h4 className="text-xs sm:text-sm font-bold text-[var(--text-main)] truncate">
              {t('a11yReadabilityTitle')}
            </h4>
            {!compact && (
              <p className="text-[10px] text-[var(--text-muted)] tracking-wide">
                {t('a11yReadabilityDesc')}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={resetReadability}
          className="px-2.5 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] text-[10px] font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
          title={t('a11yResetReadability')}
        >
          <RotateCcw size={12} />
          <span>{t('uiScaleResetBtn')}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-[var(--text-secondary)]">{t('a11yLineHeight')}</span>
            <span className="font-mono tabular-nums text-[var(--accent)]">{lineHeight.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="1.4"
            max="2.1"
            step="0.05"
            value={lineHeight}
            onChange={(e) => setLineHeight(parseFloat(e.target.value))}
            className="w-full accent-[var(--accent)] cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-[var(--text-secondary)]">{t('a11yLetterSpacing')}</span>
            <span className="font-mono tabular-nums text-[var(--accent)]">
              {letterSpacing.toFixed(2)}em
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="0.12"
            step="0.01"
            value={letterSpacing}
            onChange={(e) => setLetterSpacing(parseFloat(e.target.value))}
            className="w-full accent-[var(--accent)] cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-[var(--text-secondary)]">{t('a11yWordSpacing')}</span>
            <span className="font-mono tabular-nums text-[var(--accent)]">
              {wordSpacing.toFixed(2)}em
            </span>
          </div>
          <input
            type="range"
            min="0"
            max="0.25"
            step="0.02"
            value={wordSpacing}
            onChange={(e) => setWordSpacing(parseFloat(e.target.value))}
            className="w-full accent-[var(--accent)] cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="text-[var(--text-secondary)]">{t('a11yColumnWidth')}</span>
            <span className="font-mono tabular-nums text-[var(--accent)]">{columnMeasure}ch</span>
          </div>
          <input
            type="range"
            min="55"
            max="90"
            step="1"
            value={columnMeasure}
            onChange={(e) => setColumnMeasure(parseInt(e.target.value, 10))}
            className="w-full accent-[var(--accent)] cursor-pointer"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-card)]/60 border border-[var(--border-color)]">
          <div className="flex items-center gap-2 min-w-0">
            <Eye size={15} className="text-[var(--accent)] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--text-main)] truncate">
                {t('a11yReadingRuler')}
              </p>
              <p className="text-[10px] text-[var(--text-muted)] truncate">
                {t('a11yReadingRulerDesc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={readingRulerEnabled}
            onClick={() => setReadingRulerEnabled(!readingRulerEnabled)}
            className={cn(
              'w-10 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer border',
              readingRulerEnabled
                ? 'bg-[var(--accent)] border-[var(--accent)]'
                : 'bg-[var(--bg-sidebar)] border-[var(--border-color)]',
            )}
          >
            <span
              className={cn(
                'block w-3.5 h-3.5 rounded-full bg-[var(--switch-thumb)] transition-transform',
                readingRulerEnabled ? 'translate-x-5' : 'translate-x-0.5',
              )}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-card)]/60 border border-[var(--border-color)]">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles size={15} className="text-[var(--accent)] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--text-main)] truncate">
                {t('a11ySoftContrast')}
              </p>
              <p className="text-[10px] text-[var(--text-muted)] truncate">
                {t('a11ySoftContrastDesc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={softenPeakContrast}
            onClick={() => setSoftenPeakContrast(!softenPeakContrast)}
            className={cn(
              'w-10 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer border',
              softenPeakContrast
                ? 'bg-[var(--accent)] border-[var(--accent)]'
                : 'bg-[var(--bg-sidebar)] border-[var(--border-color)]',
            )}
          >
            <span
              className={cn(
                'block w-3.5 h-3.5 rounded-full bg-[var(--switch-thumb)] transition-transform',
                softenPeakContrast ? 'translate-x-5' : 'translate-x-0.5',
              )}
            />
          </button>
        </div>
      </div>
    </div>
  );
};
