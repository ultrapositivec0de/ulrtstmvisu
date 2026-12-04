import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  SlidersHorizontal,
  RotateCw,
  RotateCcw,
  Check,
  Loader2,
  Upload,
} from 'lucide-react';
import { BaseModal } from '../modals/BaseModal';
import { useEditorStore } from '../../store';
import { getTranslation, type TranslationKey } from '../../locales';
import { useImageOptimizerStore } from '../../store/imageOptimizerStore';
import { useMediaPreferencesStore } from '../../store/mediaPreferencesStore';
import {
  computeAspectCropRect,
  processImageBatchWithTransforms,
  processImageWithTransform,
  type CropAspectRatioPreset,
  type ImageOptimizeResult,
  type ImageOptimizeTransform,
} from '../../services/media/imageCompressionService';
import { ImageCropPreview } from './ImageCropPreview';
import { ImageOptimizerControlsPanel } from './ImageOptimizerControlsPanel';
import { cn } from '../../lib/utils';

const ASPECT_OPTIONS: Array<{ value: CropAspectRatioPreset; labelKey?: TranslationKey; rawLabel?: string }> = [
  { value: 'free', labelKey: 'imgOptCropFree' },
  { value: '16:9', rawLabel: '16:9' },
  { value: '4:3', rawLabel: '4:3' },
  { value: '1:1', rawLabel: '1:1' },
];

export const ImageOptimizerModal: React.FC = () => {
  const isOpen = useImageOptimizerStore((s) => s.isOpen);
  const inspections = useImageOptimizerStore((s) => s.inspections);
  const finishOptimizer = useImageOptimizerStore((s) => s.finishOptimizer);

  const prefCompressionEnabled = useMediaPreferencesStore((s) => s.isCompressionEnabled);
  const prefFormat = useMediaPreferencesStore((s) => s.outputFormat);
  const prefQuality = useMediaPreferencesStore((s) => s.quality);
  const prefMaxDim = useMediaPreferencesStore((s) => s.maxDimension);
  const prefSmartAntiBloat = useMediaPreferencesStore((s) => s.smartAntiBloatCompression);
  const prefWatermark = useMediaPreferencesStore((s) => s.watermark);
  const setPrefFormat = useMediaPreferencesStore((s) => s.setOutputFormat);
  const setPrefQuality = useMediaPreferencesStore((s) => s.setQuality);
  const setPrefMaxDim = useMediaPreferencesStore((s) => s.setMaxDimension);
  const setPrefWatermark = useMediaPreferencesStore((s) => s.setWatermark);

  const currentLang = useEditorStore((s) => s.currentLang);
  const t = (key: TranslationKey) => getTranslation(currentLang, key);

  const [activeIndex, setActiveIndex] = useState(0);
  const [transformsMap, setTransformsMap] = useState<Record<number, ImageOptimizeTransform>>({});
  const [aspectMap, setAspectMap] = useState<Record<number, CropAspectRatioPreset>>({});
  const [previewResult, setPreviewResult] = useState<ImageOptimizeResult | null>(null);
  const [isCalculatingPreview, setIsCalculatingPreview] = useState(false);
  const [isApplyingBatch, setIsApplyingBatch] = useState(false);
  const [progressText, setProgressText] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActiveIndex(0);
    setAspectMap({});
    setIsApplyingBatch(false);
    setProgressText('');
    const initMap: Record<number, ImageOptimizeTransform> = {};
    for (let i = 0; i < inspections.length; i++) {
      const item = inspections[i];
      const shouldEnableForIdx =
        prefWatermark.enabled &&
        (prefWatermark.applyMode !== 'single' || i === 0);
      initMap[item.index] = {
        outputFormat: prefFormat,
        quality: prefQuality,
        maxDimension: prefMaxDim,
        rotationDeg: 0,
        cropRect: null,
        adaptiveSizeGuard: prefSmartAntiBloat,
        watermark: { ...prefWatermark, enabled: shouldEnableForIdx },
      };
    }
    setTransformsMap(initMap);
  }, [isOpen, inspections]);

  const activeInspection = inspections[activeIndex] || inspections[0];
  const currentTransform: ImageOptimizeTransform = useMemo(() => {
    if (!activeInspection) {
      return {
        outputFormat: prefFormat,
        quality: prefQuality,
        maxDimension: prefMaxDim,
        rotationDeg: 0,
        cropRect: null,
        adaptiveSizeGuard: prefSmartAntiBloat,
        watermark: { ...prefWatermark },
      };
    }
    return (
      transformsMap[activeInspection.index] || {
        outputFormat: prefFormat,
        quality: prefQuality,
        maxDimension: prefMaxDim,
        rotationDeg: 0,
        cropRect: null,
        adaptiveSizeGuard: prefSmartAntiBloat,
        watermark: { ...prefWatermark },
      }
    );
  }, [activeInspection, transformsMap, prefFormat, prefQuality, prefMaxDim, prefSmartAntiBloat, prefWatermark]);

  const activeAspect: CropAspectRatioPreset = activeInspection
    ? aspectMap[activeInspection.index] || 'free'
    : 'free';

  const updateCurrentTransform = useCallback(
    (patch: Partial<ImageOptimizeTransform>, syncPrefs = false) => {
      if (!activeInspection) return;
      setTransformsMap((prev) => {
        const cur = prev[activeInspection.index] || currentTransform;
        return {
          ...prev,
          [activeInspection.index]: { ...cur, ...patch },
        };
      });
      if (syncPrefs) {
        if (patch.outputFormat !== undefined) setPrefFormat(patch.outputFormat);
        if (patch.quality !== undefined) setPrefQuality(patch.quality);
        if (patch.maxDimension !== undefined) setPrefMaxDim(patch.maxDimension);
      }
    },
    [activeInspection, currentTransform, setPrefFormat, setPrefQuality, setPrefMaxDim]
  );

  const updateCurrentWatermark = useCallback(
    (patch: Partial<NonNullable<ImageOptimizeTransform['watermark']>>, syncPrefs = false) => {
      if (!activeInspection) return;
      const baseWm = currentTransform.watermark || prefWatermark;
      const nextWm = { ...baseWm, ...patch };
      setTransformsMap((prev) => {
        const next: Record<number, ImageOptimizeTransform> = { ...prev };
        if (syncPrefs && nextWm.applyMode === 'batch' && inspections.length > 1) {
          for (const item of inspections) {
            const cur = prev[item.index] || currentTransform;
            next[item.index] = {
              ...cur,
              watermark:
                item.index === activeInspection.index
                  ? nextWm
                  : { ...(cur.watermark || prefWatermark), ...patch },
            };
          }
        } else if (patch.applyMode === 'single' && inspections.length > 1) {
          for (const item of inspections) {
            const cur = prev[item.index] || currentTransform;
            next[item.index] = {
              ...cur,
              watermark: {
                ...(cur.watermark || prefWatermark),
                applyMode: 'single',
                enabled: item.index === activeInspection.index ? nextWm.enabled : false,
              },
            };
          }
        } else {
          const cur = prev[activeInspection.index] || currentTransform;
          next[activeInspection.index] = { ...cur, watermark: nextWm };
        }
        return next;
      });
      if (syncPrefs) {
        setPrefWatermark(patch);
      }
    },
    [activeInspection, inspections, currentTransform, prefWatermark, setPrefWatermark]
  );

  const handleSaveWatermarkPosAsDefault = useCallback(() => {
    const wm = currentTransform.watermark || prefWatermark;
    setPrefWatermark({ posX: wm.posX, posY: wm.posY });
  }, [currentTransform.watermark, prefWatermark, setPrefWatermark]);

  // Live size + dimension preview calculation with small debounce
  useEffect(() => {
    if (!isOpen || !activeInspection) return;
    let cancelled = false;

    const timer = setTimeout(async () => {
      setIsCalculatingPreview(true);
      try {
        const res = await processImageWithTransform(
          activeInspection.file,
          currentTransform,
          activeInspection
        );
        if (cancelled) return;
        setPreviewResult(res);
      } catch {
        if (!cancelled) setPreviewResult(null);
      } finally {
        if (!cancelled) setIsCalculatingPreview(false);
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, activeInspection, currentTransform]);

  const hasAnyUnsupportedFile = useMemo(
    () => inspections.some((i) => i.status === 'unsupported_format'),
    [inspections]
  );

  const handleAspectSelect = (preset: CropAspectRatioPreset) => {
    if (!activeInspection) return;
    setAspectMap((prev) => ({ ...prev, [activeInspection.index]: preset }));
    if (preset === 'free') {
      updateCurrentTransform({ cropRect: null });
      return;
    }
    const w = previewResult?.originalWidth || 16;
    const h = previewResult?.originalHeight || 9;
    const rect = computeAspectCropRect(w, h, preset);
    updateCurrentTransform({ cropRect: rect });
  };

  const handleApplyToAll = () => {
    const { outputFormat, quality, maxDimension, watermark } = currentTransform;
    const normalizedWatermark =
      watermark && watermark.enabled && watermark.applyMode === 'single'
        ? { ...watermark, applyMode: 'batch' as const }
        : watermark;
    setPrefFormat(outputFormat);
    setPrefQuality(quality);
    setPrefMaxDim(maxDimension);
    if (normalizedWatermark) setPrefWatermark(normalizedWatermark);
    setTransformsMap((prev) => {
      const next: Record<number, ImageOptimizeTransform> = {};
      for (const item of inspections) {
        const existing = prev[item.index] || currentTransform;
        next[item.index] = {
          ...existing,
          outputFormat,
          quality,
          maxDimension,
          watermark: normalizedWatermark ? { ...normalizedWatermark } : existing.watermark,
        };
      }
      return next;
    });
  };

  const handleCancel = () => {
    if (isApplyingBatch) return;
    finishOptimizer(null);
  };

  const handleKeepOriginals = () => {
    if (isApplyingBatch || hasAnyUnsupportedFile) return;
    finishOptimizer(inspections.map((i) => i.file));
  };

  const handleApplyAndUpload = async () => {
    if (isApplyingBatch) return;
    setIsApplyingBatch(true);
    try {
      const files = await processImageBatchWithTransforms(
        inspections,
        transformsMap,
        currentTransform,
        (cur, total, name) => setProgressText(`${cur}/${total}: ${name}`)
      );
      finishOptimizer(files);
    } finally {
      setIsApplyingBatch(false);
      setProgressText('');
    }
  };



  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleCancel}
      size="xl"
      priority="critical"
      closeOnBackdropClick={!isApplyingBatch}
      title={t('imgOptModalTitle')}
      subtitle={t('imgOptModalSubtitle')}
      icon={SlidersHorizontal}
      bodyClassName="p-4 sm:p-5 space-y-4"
      footer={
        <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--modal-border)] bg-[var(--modal-bg)] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={isApplyingBatch}
            onClick={handleCancel}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer disabled:opacity-50"
          >
            {t('cancel')}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {!hasAnyUnsupportedFile && (
              <button
                type="button"
                disabled={isApplyingBatch}
                onClick={handleKeepOriginals}
                className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-main)] hover:bg-[var(--border-color)]/35 transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                <Upload size={14} />
                <span>{t('imgOptUploadOriginalBtn')}</span>
              </button>
            )}

            <button
              type="button"
              disabled={isApplyingBatch}
              onClick={() => void handleApplyAndUpload()}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--accent)] text-[var(--accent-text)] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
            >
              {isApplyingBatch ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              <span>{t('imgOptApplyUploadBtn')}</span>
            </button>
          </div>
        </div>
      }
    >
      {/* Multi-file strip */}
      {inspections.length > 1 && (
        <div className="flex items-center justify-between gap-2 pb-1">
          <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1 flex-1 min-w-0">
            {inspections.map((item, idx) => (
              <button
                key={`${item.index}-${item.file.name}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  'px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer max-w-[180px] truncate',
                  idx === activeIndex
                    ? 'border-[var(--accent)] bg-[rgb(var(--accent-color)/0.14)] text-[var(--text-main)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-card)]/40 text-[var(--text-muted)] hover:text-[var(--text-main)]'
                )}
              >
                {idx + 1}. {item.file.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleApplyToAll}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--accent)] hover:border-[var(--accent)] transition-colors shrink-0 cursor-pointer"
          >
            {t('imgOptApplyAllPresetBtn').replace('{count}', String(inspections.length))}
          </button>
        </div>
      )}

      {/* Main 2-column workspace */}
      {activeInspection && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Interactive Crop & Rotate */}
          <div className="lg:col-span-7 space-y-3">
            <ImageCropPreview
              file={activeInspection.file}
              rotationDeg={currentTransform.rotationDeg}
              cropRect={currentTransform.cropRect}
              aspectPreset={activeAspect}
              onChangeCrop={(rect) => updateCurrentTransform({ cropRect: rect })}
              watermark={currentTransform.watermark}
              onChangeWatermarkPos={(posX, posY) => updateCurrentWatermark({ posX, posY }, false)}
              onChangeWatermarkScale={(scalePct) => updateCurrentWatermark({ scalePct }, true)}
              alt={activeInspection.file.name}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 bg-[var(--bg-card)]/50 p-1 rounded-lg border border-[var(--border-color)]">
                {ASPECT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleAspectSelect(opt.value)}
                    className={cn(
                      'px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer',
                      activeAspect === opt.value
                        ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    )}
                  >
                    {opt.labelKey ? t(opt.labelKey) : opt.rawLabel}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateCurrentTransform({
                      rotationDeg: ((currentTransform.rotationDeg + 90) % 360) as 0 | 90 | 180 | 270,
                      cropRect: null,
                    })
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-main)] hover:border-[var(--accent)] flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCw size={13} />
                  <span>{t('imgOptRotateBtn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAspectMap((prev) => ({ ...prev, [activeInspection.index]: 'free' }));
                    updateCurrentTransform({ cropRect: null, rotationDeg: 0 });
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw size={13} />
                  <span>{t('imgOptResetCropBtn')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Before/After metrics + format + quality + max dimension + watermark */}
          <ImageOptimizerControlsPanel
            originalFileSize={activeInspection.file.size}
            previewResult={previewResult}
            isCalculatingPreview={isCalculatingPreview}
            currentTransform={currentTransform}
            savedDefaultWatermark={prefWatermark}
            initialSubTab={!prefCompressionEnabled && prefWatermark.enabled ? 'watermark' : 'format'}
            isApplyingBatch={isApplyingBatch}
            progressText={progressText}
            onUpdateTransform={updateCurrentTransform}
            onUpdateWatermark={updateCurrentWatermark}
            onSaveWatermarkPosAsDefault={handleSaveWatermarkPosAsDefault}
            t={t}
          />
        </div>
      )}
    </BaseModal>
  );
};
