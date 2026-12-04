import React, { useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import type { TranslationKey } from '../../locales';
import { formatBytes } from '../../services/media/imageFormatGuard';
import type {
  CompressionOutputFormat,
  ImageOptimizeResult,
  ImageOptimizeTransform,
  MaxImageDimension,
} from '../../services/media/imageCompressionService';
import {
  DEFAULT_WATERMARK_CONFIG,
  type WatermarkConfig,
} from '../../services/media/imageWatermarkRenderer';
import { WatermarkControlsSection } from './WatermarkControlsSection';
import { cn } from '../../lib/utils';

const FORMAT_OPTIONS: Array<{ value: CompressionOutputFormat; labelKey?: TranslationKey; rawLabel?: string }> = [
  { value: 'original', labelKey: 'imgOptFormatOriginal' },
  { value: 'image/webp', rawLabel: 'WebP' },
  { value: 'image/jpeg', rawLabel: 'JPEG' },
  { value: 'image/png', rawLabel: 'PNG' },
];

const DIMENSION_OPTIONS: Array<{ value: MaxImageDimension; labelKey?: TranslationKey; rawLabel?: string }> = [
  { value: null, labelKey: 'imgOptDimKeep' },
  { value: 2560, rawLabel: '2560px' },
  { value: 2048, rawLabel: '2048px' },
  { value: 1600, rawLabel: '1600px' },
  { value: 1200, rawLabel: '1200px' },
];

interface ImageOptimizerControlsPanelProps {
  originalFileSize: number;
  previewResult: ImageOptimizeResult | null;
  isCalculatingPreview: boolean;
  currentTransform: ImageOptimizeTransform;
  savedDefaultWatermark: WatermarkConfig;
  initialSubTab?: 'format' | 'watermark';
  isApplyingBatch: boolean;
  progressText: string;
  onUpdateTransform: (patch: Partial<ImageOptimizeTransform>, syncPrefs?: boolean) => void;
  onUpdateWatermark: (patch: Partial<WatermarkConfig>, syncPrefs?: boolean) => void;
  onSaveWatermarkPosAsDefault: () => void;
  t: (key: TranslationKey) => string;
}

export const ImageOptimizerControlsPanel: React.FC<ImageOptimizerControlsPanelProps> = ({
  originalFileSize,
  previewResult,
  isCalculatingPreview,
  currentTransform,
  savedDefaultWatermark,
  initialSubTab = 'format',
  isApplyingBatch,
  progressText,
  onUpdateTransform,
  onUpdateWatermark,
  onSaveWatermarkPosAsDefault,
  t,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'format' | 'watermark'>(initialSubTab);

  const activeWm = currentTransform.watermark || savedDefaultWatermark || DEFAULT_WATERMARK_CONFIG;
  const isPosModified =
    Math.abs(activeWm.posX - savedDefaultWatermark.posX) > 0.015 ||
    Math.abs(activeWm.posY - savedDefaultWatermark.posY) > 0.015;

  const isLossyTarget =
    currentTransform.outputFormat === 'image/webp' ||
    currentTransform.outputFormat === 'image/jpeg' ||
    (currentTransform.outputFormat === 'original' &&
      (previewResult?.targetMime === 'image/webp' ||
        previewResult?.targetMime === 'image/jpeg'));

  const deltaLabel = previewResult
    ? previewResult.savedBytes > 0
      ? `-${previewResult.savedPercent}%`
      : previewResult.savedBytes < 0
        ? `+${Math.abs(previewResult.savedPercent)}%`
        : '0%'
    : '—';

  return (
    <div className="lg:col-span-5 space-y-3.5">
      {/* Before / After metrics */}
      <div className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)]/60 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--text-muted)]">{t('imgOptComparisonTitle')}</span>
          {isCalculatingPreview && <Loader2 size={13} className="animate-spin text-[var(--accent)]" />}
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">{t('imgOptBeforeLabel')}</div>
            <div className="font-mono font-bold text-[var(--text-main)] tabular-nums mt-0.5">
              {formatBytes(originalFileSize)}
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
              {previewResult ? `${previewResult.originalWidth} × ${previewResult.originalHeight} px` : '—'}
            </div>
          </div>

          <div>
            <div className="text-[11px] text-[var(--text-muted)]">{t('imgOptAfterLabel')}</div>
            <div className="font-mono font-bold text-[var(--accent)] tabular-nums mt-0.5">
              {previewResult ? formatBytes(previewResult.outputSize) : '—'}
              {previewResult && (
                <span className="ml-1.5 text-[11px] opacity-85">({deltaLabel})</span>
              )}
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
              {previewResult ? `${previewResult.outputWidth} × ${previewResult.outputHeight} px` : '—'}
            </div>
          </div>
        </div>

        {previewResult?.isLargerThanOriginal && (
          <div className="p-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-[11px] text-amber-300 flex items-start gap-2">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span className="leading-snug">{t('imgOptBloatWarning')}</span>
          </div>
        )}

        {previewResult &&
          !previewResult.isLargerThanOriginal &&
          previewResult.targetMime === 'image/png' &&
          previewResult.outputSize > previewResult.originalSize && (
            <div className="p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-main)]/60 text-[11px] text-[var(--text-muted)] flex items-center justify-between gap-2">
              <span className="leading-snug">{t('imgOptPngSwitchWebpHint')}</span>
              <button
                type="button"
                onClick={() => onUpdateTransform({ outputFormat: 'image/webp' }, true)}
                className="px-2 py-1 rounded border border-[var(--accent)] text-[10px] font-bold text-[var(--accent)] shrink-0 cursor-pointer hover:bg-[rgb(var(--accent-color)/0.12)]"
              >
                WebP
              </button>
            </div>
          )}
      </div>

      {/* Sub-tabs: Format & Size vs Watermark Stamp */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)]/40">
        <button
          type="button"
          onClick={() => setActiveSubTab('format')}
          className={cn(
            'py-1.5 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer truncate',
            activeSubTab === 'format'
              ? 'bg-[var(--accent)] text-[var(--accent-text)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          )}
        >
          {t('imgOptTabFormatSize')}
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('watermark')}
          className={cn(
            'py-1.5 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer truncate',
            activeSubTab === 'watermark'
              ? 'bg-[var(--accent)] text-[var(--accent-text)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          )}
        >
          {t('imgOptTabWatermark')} {activeWm.enabled ? '· ON' : ''}
        </button>
      </div>

      {activeSubTab === 'format' ? (
        <div className="space-y-3.5">
          {/* Output format */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)] block">
              {t('imgOptFormatLabel')}
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {FORMAT_OPTIONS.map((opt) => {
                const active = currentTransform.outputFormat === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateTransform({ outputFormat: opt.value }, true)}
                    className={cn(
                      'py-1.5 px-2 rounded-lg border text-xs font-bold transition-colors cursor-pointer truncate',
                      active
                        ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.16)] text-[var(--text-main)]'
                        : 'border-[var(--border-color)] bg-[var(--bg-card)]/40 text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    )}
                  >
                    {opt.labelKey ? t(opt.labelKey) : opt.rawLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quality slider */}
          {isLossyTarget && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-muted)]">{t('imgOptQualityLabel')}</span>
                <span className="font-mono font-bold text-[var(--accent)] tabular-nums">
                  {currentTransform.quality}%
                </span>
              </div>
              <input
                type="range"
                min={60}
                max={98}
                step={1}
                value={Number.isFinite(currentTransform.quality) ? currentTransform.quality : 84}
                onChange={(e) => onUpdateTransform({ quality: Number(e.target.value) }, true)}
                className="w-full accent-[var(--accent)] cursor-pointer"
              />
            </div>
          )}

          {/* Max dimension */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-muted)] block">
              {t('imgOptMaxDimLabel')}
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {DIMENSION_OPTIONS.map((opt) => {
                const active = currentTransform.maxDimension === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => onUpdateTransform({ maxDimension: opt.value }, true)}
                    className={cn(
                      'py-1.5 px-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer truncate',
                      active
                        ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.16)] text-[var(--text-main)]'
                        : 'border-[var(--border-color)] bg-[var(--bg-card)]/40 text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    )}
                  >
                    {opt.labelKey ? t(opt.labelKey) : opt.rawLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <WatermarkControlsSection
          watermark={activeWm}
          onChange={(patch) => {
            const isOnlyPositionPatch =
              Object.keys(patch).every((k) => k === 'posX' || k === 'posY');
            onUpdateWatermark(patch, !isOnlyPositionPatch);
          }}
          onSavePositionAsDefault={onSaveWatermarkPosAsDefault}
          isPositionModifiedFromDefault={isPosModified}
          outputWidthPx={previewResult?.outputWidth}
          showDragHint
          t={t}
        />
      )}

      {isApplyingBatch && progressText && (
        <div className="text-xs font-mono text-[var(--accent)] flex items-center gap-2 pt-1">
          <Loader2 size={13} className="animate-spin shrink-0" />
          <span className="truncate">{progressText}</span>
        </div>
      )}
    </div>
  );
};
