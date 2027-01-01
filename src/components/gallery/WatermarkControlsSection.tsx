import React, { useRef, useState } from 'react';
import { Type, Image as ImageIcon, Upload, X, BookmarkCheck } from 'lucide-react';
import type { TranslationKey } from '../../locales';
import {
  computeEffectiveStampWidthPx,
  prepareWatermarkImageDataUrl,
  type WatermarkConfig,
  type WatermarkMaxWidthPx,
} from '../../services/media/imageWatermarkRenderer';
import { cn } from '../../lib/utils';

const TEXT_COLOR_PRESETS = ['#ffffff', '#111827', '#f59e0b', '#22d3ee', '#fb7185'];

const MAX_WIDTH_OPTIONS: Array<{ value: WatermarkMaxWidthPx; labelKey?: TranslationKey; rawLabel?: string }> = [
  { value: null, labelKey: 'imgWmMaxWidthAuto' },
  { value: 160, rawLabel: '160px' },
  { value: 240, rawLabel: '240px' },
  { value: 360, rawLabel: '360px' },
  { value: 512, rawLabel: '512px' },
];

const ANCHOR_POINTS: Array<{ x: number; y: number; symbol: string }> = [
  { x: 0.14, y: 0.12, symbol: '↖' },
  { x: 0.5, y: 0.12, symbol: '↑' },
  { x: 0.86, y: 0.12, symbol: '↗' },
  { x: 0.14, y: 0.5, symbol: '←' },
  { x: 0.5, y: 0.5, symbol: '•' },
  { x: 0.86, y: 0.5, symbol: '→' },
  { x: 0.14, y: 0.9, symbol: '↙' },
  { x: 0.5, y: 0.9, symbol: '↓' },
  { x: 0.86, y: 0.9, symbol: '↘' },
];

interface WatermarkControlsSectionProps {
  watermark: WatermarkConfig;
  onChange: (patch: Partial<WatermarkConfig>) => void;
  onSavePositionAsDefault?: () => void;
  isPositionModifiedFromDefault?: boolean;
  outputWidthPx?: number;
  showDragHint?: boolean;
  t: (key: TranslationKey) => string;
}

export const WatermarkControlsSection: React.FC<WatermarkControlsSectionProps> = ({
  watermark,
  onChange,
  onSavePositionAsDefault,
  isPositionModifiedFromDefault,
  outputWidthPx,
  showDragHint = false,
  t,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadErr, setUploadErr] = useState('');

  const handleStampFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    setUploadErr('');
    try {
      const prepared = await prepareWatermarkImageDataUrl(file);
      onChange({
        mode: 'image',
        enabled: true,
        imageDataUrl: prepared.dataUrl,
        imageName: prepared.name,
      });
    } catch (err: any) {
      setUploadErr(err?.message || 'Unsupported stamp file');
    }
  };

  const renderedStampPx =
    outputWidthPx && outputWidthPx > 0
      ? computeEffectiveStampWidthPx(outputWidthPx, watermark.scalePct, watermark.maxWidthPx)
      : null;

  return (
    <div className="space-y-3">
      {/* Enable toggle */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-xs font-bold text-[var(--text-main)] block">
            {t('imgWmEnableTitle')}
          </span>
          <span className="text-[11px] text-[var(--text-muted)] leading-snug block mt-0.5">
            {t('imgWmEnableHint')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onChange({ enabled: !watermark.enabled })}
          className={cn(
            'w-9 h-5 rounded-full relative transition-all cursor-pointer shrink-0',
            watermark.enabled ? 'bg-cyan-600' : 'surface-card-hover'
          )}
        >
          <div
            className={cn(
              'absolute top-0.5 w-4 h-4 rounded-full bg-[var(--switch-thumb)] transition-all shadow-xs',
              watermark.enabled ? 'left-4.5' : 'left-0.5'
            )}
          />
        </button>
      </div>

      {/* Scope selector: Single vs Batch */}
      <div className="space-y-1">
        <span className="text-[11px] font-semibold text-[var(--text-muted)] block">
          {t('imgWmApplyScopeLabel')}
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ applyMode: 'batch' })}
            className={cn(
              'py-1.5 px-2 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer truncate',
              watermark.applyMode === 'batch'
                ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.16)] text-[var(--text-main)]'
                : 'border-[var(--border-color)] bg-[var(--bg-card)]/40 text-[var(--text-muted)]'
            )}
          >
            {t('imgWmApplyBatchBtn')}
          </button>
          <button
            type="button"
            onClick={() => onChange({ applyMode: 'single' })}
            className={cn(
              'py-1.5 px-2 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer truncate',
              watermark.applyMode === 'single'
                ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.16)] text-[var(--text-main)]'
                : 'border-[var(--border-color)] bg-[var(--bg-card)]/40 text-[var(--text-muted)]'
            )}
          >
            {t('imgWmApplySingleBtn')}
          </button>
        </div>
      </div>

      {/* Mode tabs: Text vs Image */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onChange({ mode: 'text' })}
          className={cn(
            'py-1.5 px-2.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors',
            watermark.mode === 'text'
              ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.16)] text-[var(--text-main)]'
              : 'border-[var(--border-color)] bg-[var(--bg-card)]/40 text-[var(--text-muted)]'
          )}
        >
          <Type size={13} />
          <span>{t('imgWmModeText')}</span>
        </button>

        <button
          type="button"
          onClick={() => onChange({ mode: 'image' })}
          className={cn(
            'py-1.5 px-2.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors',
            watermark.mode === 'image'
              ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.16)] text-[var(--text-main)]'
              : 'border-[var(--border-color)] bg-[var(--bg-card)]/40 text-[var(--text-muted)]'
          )}
        >
          <ImageIcon size={13} />
          <span>{t('imgWmModeImage')}</span>
        </button>
      </div>

      {/* Mode-specific inputs */}
      {watermark.mode === 'text' ? (
        <div key="wm-mode-text" className="space-y-2">
          <input
            key="wm-text-input"
            type="text"
            value={watermark.text ?? ''}
            maxLength={80}
            placeholder={t('imgWmTextPlaceholder')}
            onChange={(e) => onChange({ text: e.target.value })}
            className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-input)] text-xs text-[var(--text-main)] outline-none focus:border-[var(--accent)]"
          />

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {t('imgWmColorLabel')}
            </span>
            <div className="flex items-center gap-1.5">
              {TEXT_COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => onChange({ textColor: hex })}
                  style={{ backgroundColor: hex }}
                  aria-label={hex}
                  className={cn(
                    'w-5 h-5 rounded border cursor-pointer transition-transform',
                    (watermark.textColor || '#ffffff').toLowerCase() === hex
                      ? 'border-[var(--accent)] scale-110'
                      : 'border-[var(--border-color)]'
                  )}
                />
              ))}
              <input
                key="wm-color-input"
                type="color"
                value={watermark.textColor ?? '#ffffff'}
                onChange={(e) => onChange({ textColor: e.target.value })}
                className="w-6 h-5 rounded border border-[var(--border-color)] bg-transparent cursor-pointer p-0"
              />
            </div>
          </div>
        </div>
      ) : (
        <div key="wm-mode-image" className="space-y-2">
          <input
            key="wm-file-input"
            ref={fileInputRef}
            type="file"
            accept=".svg,.png,.webp,.jpg,.jpeg,image/svg+xml,image/png,image/webp,image/jpeg"
            onChange={handleStampFileChange}
            className="hidden"
          />
          {watermark.imageDataUrl ? (
            <div className="flex items-center justify-between gap-2 p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)]/60">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={watermark.imageDataUrl}
                  alt={watermark.imageName || 'Stamp'}
                  className="w-9 h-9 rounded border border-[var(--border-color)] bg-[var(--bg-main)] object-contain shrink-0 p-0.5"
                />
                <span className="text-xs font-medium text-[var(--text-main)] truncate">
                  {watermark.imageName || 'stamp'}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2 py-1 rounded border border-[var(--border-color)] text-[11px] font-semibold text-[var(--text-main)] hover:border-[var(--accent)] cursor-pointer"
                >
                  {t('imgWmChangeFileBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ imageDataUrl: null, imageName: null })}
                  className="p-1 rounded text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                  aria-label={t('clear')}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-2 px-3 rounded-lg border border-dashed border-[var(--border-color)] hover:border-[var(--accent)] bg-[var(--bg-card)]/40 text-xs font-semibold text-[var(--text-main)] flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Upload size={14} />
              <span>{t('imgWmUploadFileBtn')}</span>
            </button>
          )}
          {uploadErr && <div className="text-[11px] text-rose-400">{uploadErr}</div>}
        </div>
      )}

      {/* Anchor position grid + drag coordinates */}
      <div className="flex items-start justify-between gap-3 pt-1">
        <div className="space-y-1 flex-1 min-w-0">
          <div className="text-[11px] font-semibold text-[var(--text-muted)]">
            {t('imgWmPositionLabel')}
          </div>
          <div className="text-[11px] font-mono text-[var(--accent)] tabular-nums">
            X: {Math.round(watermark.posX * 100)}% · Y: {Math.round(watermark.posY * 100)}%
          </div>
          {showDragHint && (
            <div className="text-[10px] text-[var(--text-muted)] leading-snug">
              {t('imgWmDragHint')}
            </div>
          )}
          {onSavePositionAsDefault && isPositionModifiedFromDefault && (
            <button
              type="button"
              onClick={onSavePositionAsDefault}
              className="mt-1 px-2 py-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-card)] text-[10px] font-bold text-[var(--accent)] hover:border-[var(--accent)] flex items-center gap-1 cursor-pointer"
            >
              <BookmarkCheck size={12} />
              <span>{t('imgWmSavePosDefaultBtn')}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1 shrink-0 p-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)]/50">
          {ANCHOR_POINTS.map((pt, idx) => {
            const isActive =
              Math.abs(watermark.posX - pt.x) < 0.04 &&
              Math.abs(watermark.posY - pt.y) < 0.04;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onChange({ posX: pt.x, posY: pt.y })}
                className={cn(
                  'w-6 h-6 rounded text-xs font-bold flex items-center justify-center cursor-pointer transition-colors',
                  isActive
                    ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-main)]/60'
                )}
              >
                {pt.symbol}
              </button>
            );
          })}
        </div>
      </div>

      {/* Size (%) & Max Width (px) + Opacity sliders */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--text-muted)]">{t('imgWmScaleLabel')}</span>
            <span className="font-mono font-bold text-[var(--accent)] tabular-nums">
              {watermark.scalePct}%{renderedStampPx ? ` · ~${renderedStampPx}px` : ''}
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={60}
            step={1}
            value={Number.isFinite(watermark.scalePct) ? watermark.scalePct : 20}
            onChange={(e) => onChange({ scalePct: Number(e.target.value) })}
            className="w-full accent-[var(--accent)] cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--text-muted)]">{t('imgWmOpacityLabel')}</span>
            <span className="font-mono font-bold text-[var(--accent)] tabular-nums">
              {watermark.opacityPct}%
            </span>
          </div>
          <input
            type="range"
            min={10}
            max={100}
            step={2}
            value={Number.isFinite(watermark.opacityPct) ? watermark.opacityPct : 70}
            onChange={(e) => onChange({ opacityPct: Number(e.target.value) })}
            className="w-full accent-[var(--accent)] cursor-pointer"
          />
        </div>
      </div>

      {/* Max pixel width cap for stamp before compositing into 1 file */}
      <div className="space-y-1">
        <span className="text-[11px] font-semibold text-[var(--text-muted)] block">
          {t('imgWmMaxWidthLabel')}
        </span>
        <div className="grid grid-cols-5 gap-1">
          {MAX_WIDTH_OPTIONS.map((opt) => (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onChange({ maxWidthPx: opt.value })}
              className={cn(
                'py-1 px-1 rounded-lg border text-[10px] font-bold transition-colors cursor-pointer truncate',
                watermark.maxWidthPx === opt.value
                  ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.16)] text-[var(--text-main)]'
                  : 'border-[var(--border-color)] bg-[var(--bg-card)]/40 text-[var(--text-muted)]'
              )}
            >
              {opt.labelKey ? t(opt.labelKey) : opt.rawLabel}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
