import React, { useEffect, useRef, useState } from 'react';
import {
  decodeImageSource,
  type CropAspectRatioPreset,
  type NormalizedCropRect,
} from '../../services/media/imageCompressionService';
import {
  clampWatermarkPos,
  hasActiveWatermark,
  type WatermarkConfig,
} from '../../services/media/imageWatermarkRenderer';
import { useTranslation } from '../../hooks/useTranslation';

interface ImageCropPreviewProps {
  file: File;
  rotationDeg: 0 | 90 | 180 | 270;
  cropRect: NormalizedCropRect | null;
  aspectPreset: CropAspectRatioPreset;
  onChangeCrop: (next: NormalizedCropRect | null) => void;
  watermark?: WatermarkConfig;
  onChangeWatermarkPos?: (posX: number, posY: number) => void;
  onChangeWatermarkScale?: (nextScalePct: number) => void;
  previewImageUrl?: string | null;
  alt: string;
}

type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'watermark' | 'wm-resize' | null;

const MIN_CROP_FRAC = 0.08;

export const ImageCropPreview: React.FC<ImageCropPreviewProps> = ({
  file,
  rotationDeg,
  cropRect,
  aspectPreset,
  onChangeCrop,
  watermark,
  onChangeWatermarkPos,
  onChangeWatermarkScale,
  previewImageUrl,
  alt,
}) => {
  const { t } = useTranslation();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 16, h: 9 });
  const [stageWidthPx, setStageWidthPx] = useState<number>(420);

  const dragStateRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    startRect: NormalizedCropRect;
    startWmX: number;
    startWmY: number;
    startWmScale: number;
  } | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0) {
        setStageWidthPx(rect.width);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [sourceUrl]);

  useEffect(() => {
    let cancelled = false;
    let generatedUrl: string | null = null;

    async function preparePreview() {
      if (rotationDeg !== 0) {
        try {
          const decoded = await decodeImageSource(file);
          try {
            const quarter = rotationDeg === 90 || rotationDeg === 270;
            const rotW = quarter ? decoded.height : decoded.width;
            const rotH = quarter ? decoded.width : decoded.height;
            const maxPreviewSide = 1280;
            const scale =
              Math.max(rotW, rotH) > maxPreviewSide
                ? maxPreviewSide / Math.max(rotW, rotH)
                : 1;
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(rotW * scale));
            canvas.height = Math.max(1, Math.round(rotH * scale));
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.save();
              ctx.translate(canvas.width / 2, canvas.height / 2);
              ctx.rotate((rotationDeg * Math.PI) / 180);
              const drawable: CanvasImageSource = (decoded.bitmap || decoded.imageEl)!;
              ctx.drawImage(
                drawable,
                (-decoded.width * scale) / 2,
                (-decoded.height * scale) / 2,
                decoded.width * scale,
                decoded.height * scale
              );
              ctx.restore();
              const blob = await new Promise<Blob | null>((res) =>
                canvas.toBlob((b) => res(b), 'image/webp', 0.85)
              );
              if (blob && !cancelled) {
                generatedUrl = URL.createObjectURL(blob);
                setSourceUrl(generatedUrl);
                setDims({ w: rotW, h: rotH });
                return;
              }
            }
          } finally {
            decoded.close();
          }
        } catch {
          // fallback below
        }
      }

      if (previewImageUrl && !cancelled) {
        setSourceUrl(previewImageUrl);
      } else if (!cancelled) {
        generatedUrl = URL.createObjectURL(file);
        setSourceUrl(generatedUrl);
      }

      try {
        const decoded = await decodeImageSource(file);
        if (!cancelled) {
          const quarter = rotationDeg === 90 || rotationDeg === 270;
          setDims({
            w: quarter ? decoded.height : decoded.width,
            h: quarter ? decoded.width : decoded.height,
          });
        }
        decoded.close();
      } catch {
        // keep defaults
      }
    }

    void preparePreview();

    return () => {
      cancelled = true;
      if (generatedUrl) {
        URL.revokeObjectURL(generatedUrl);
      }
    };
  }, [file, rotationDeg, previewImageUrl]);

  const activeRect: NormalizedCropRect = cropRect || { x: 0, y: 0, width: 1, height: 1 };

  const startPointerDrag = (mode: DragMode, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragStateRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startRect: { ...activeRect },
      startWmX: watermark?.posX ?? 0.86,
      startWmY: watermark?.posY ?? 0.9,
      startWmScale: watermark?.scalePct ?? 18,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    const stage = stageRef.current;
    if (!drag || !stage || !drag.mode) return;

    const bounds = stage.getBoundingClientRect();
    if (bounds.width <= 0 || bounds.height <= 0) return;

    if (drag.mode === 'watermark') {
      if (!onChangeWatermarkPos) return;
      const cropPxW = Math.max(1, bounds.width * activeRect.width);
      const cropPxH = Math.max(1, bounds.height * activeRect.height);
      const dxCrop = (e.clientX - drag.startX) / cropPxW;
      const dyCrop = (e.clientY - drag.startY) / cropPxH;
      onChangeWatermarkPos(
        clampWatermarkPos(drag.startWmX + dxCrop),
        clampWatermarkPos(drag.startWmY + dyCrop)
      );
      return;
    }

    if (drag.mode === 'wm-resize') {
      if (!onChangeWatermarkScale) return;
      const cropPxW = Math.max(1, bounds.width * activeRect.width);
      const deltaPct = ((e.clientX - drag.startX) / cropPxW) * 140;
      const nextScale = Math.min(60, Math.max(5, Math.round(drag.startWmScale + deltaPct)));
      onChangeWatermarkScale(nextScale);
      return;
    }

    const dx = (e.clientX - drag.startX) / bounds.width;
    const dy = (e.clientY - drag.startY) / bounds.height;
    const s = drag.startRect;

    if (drag.mode === 'move') {
      const nextX = Math.max(0, Math.min(1 - s.width, s.x + dx));
      const nextY = Math.max(0, Math.min(1 - s.height, s.y + dy));
      onChangeCrop({ ...s, x: nextX, y: nextY });
      return;
    }

    const lockedRatio =
      aspectPreset === '16:9'
        ? (16 / 9) / (dims.w / dims.h)
        : aspectPreset === '4:3'
          ? (4 / 3) / (dims.w / dims.h)
          : aspectPreset === '1:1'
            ? 1 / (dims.w / dims.h)
            : null;

    let x = s.x;
    let y = s.y;
    let w = s.width;
    let h = s.height;

    if (drag.mode.includes('e')) {
      w = Math.max(MIN_CROP_FRAC, Math.min(1 - s.x, s.width + dx));
    }
    if (drag.mode.includes('s')) {
      h = Math.max(MIN_CROP_FRAC, Math.min(1 - s.y, s.height + dy));
    }
    if (drag.mode.includes('w')) {
      const clampedDx = Math.min(s.width - MIN_CROP_FRAC, Math.max(-s.x, dx));
      x = s.x + clampedDx;
      w = s.width - clampedDx;
    }
    if (drag.mode.includes('n')) {
      const clampedDy = Math.min(s.height - MIN_CROP_FRAC, Math.max(-s.y, dy));
      y = s.y + clampedDy;
      h = s.height - clampedDy;
    }

    if (lockedRatio && lockedRatio > 0) {
      h = w / lockedRatio;
      if (y + h > 1) {
        h = 1 - y;
        w = h * lockedRatio;
      }
      if (x + w > 1) {
        w = 1 - x;
        h = w / lockedRatio;
      }
      if (w < MIN_CROP_FRAC || h < MIN_CROP_FRAC) return;
    }

    onChangeCrop({ x, y, width: w, height: h });
  };

  const endPointerDrag = () => {
    dragStateRef.current = null;
  };

  const aspectCss = `${dims.w} / ${dims.h}`;
  const wmVisible = hasActiveWatermark(watermark);
  const cropStageHeightPx = stageWidthPx * (dims.h / Math.max(1, dims.w)) * activeRect.height;
  const cropStageWidthPx = stageWidthPx * activeRect.width;
  const previewTextFontPx = wmVisible
    ? Math.max(10, Math.round(Math.min(cropStageWidthPx, cropStageHeightPx) * (watermark.scalePct / 100) * 0.28))
    : 14;

  // Reflect maxWidthPx cap proportionally in preview when set
  const naturalCropOutW = Math.max(1, Math.round(dims.w * activeRect.width));
  const cappedPctWidth =
    wmVisible && watermark.maxWidthPx
      ? Math.min(watermark.scalePct, (watermark.maxWidthPx / naturalCropOutW) * 100)
      : watermark?.scalePct ?? 18;

  return (
    <div className="relative w-full flex items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)]/75 p-2 sm:p-3 overflow-hidden select-none min-h-[220px] max-h-[340px]">
      {sourceUrl && (
        <div
          ref={stageRef}
          onPointerMove={handlePointerMove}
          onPointerUp={endPointerDrag}
          onPointerCancel={endPointerDrag}
          style={{ aspectRatio: aspectCss }}
          className="relative max-h-[310px] max-w-full overflow-hidden rounded-lg touch-none"
        >
          <img
            src={sourceUrl}
            alt={alt}
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-contain block pointer-events-none"
          />

          {/* Interactive crop frame */}
          <div
            onPointerDown={(e) => startPointerDrag('move', e)}
            style={{
              left: `${activeRect.x * 100}%`,
              top: `${activeRect.y * 100}%`,
              width: `${activeRect.width * 100}%`,
              height: `${activeRect.height * 100}%`,
              boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.52)',
            }}
            className="absolute border-2 border-[var(--accent)] cursor-move"
          >
            {/* Rule-of-thirds guides */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-35">
              <div className="border-r border-b border-[var(--text-main)]/60" />
              <div className="border-r border-b border-[var(--text-main)]/60" />
              <div className="border-b border-[var(--text-main)]/60" />
              <div className="border-r border-b border-[var(--text-main)]/60" />
              <div className="border-r border-b border-[var(--text-main)]/60" />
              <div className="border-b border-[var(--text-main)]/60" />
              <div className="border-r border-[var(--text-main)]/60" />
              <div className="border-r border-[var(--text-main)]/60" />
              <div />
            </div>

            {/* Interactive draggable & resizable Watermark preview */}
            {wmVisible && (
              <div
                onPointerDown={(e) => startPointerDrag('watermark', e)}
                style={{
                  left: `${watermark.posX * 100}%`,
                  top: `${watermark.posY * 100}%`,
                  width: watermark.mode === 'image' ? `${cappedPctWidth}%` : 'auto',
                  opacity: watermark.opacityPct / 100,
                  transform: 'translate(-50%, -50%)',
                }}
                className="group absolute z-10 cursor-grab active:cursor-grabbing rounded border border-dashed border-[var(--accent)]/85 px-1 py-0.5 select-none touch-none max-w-[90%] max-h-[82%] flex items-center justify-center"
              >
                {watermark.mode === 'image' && watermark.imageDataUrl ? (
                  <img
                    src={watermark.imageDataUrl}
                    alt="Watermark"
                    draggable={false}
                    className="w-full h-auto max-h-full object-contain pointer-events-none drop-shadow"
                  />
                ) : (
                  <span
                    style={{
                      color: watermark.textColor || '#ffffff',
                      fontSize: `${previewTextFontPx}px`,
                      textShadow: '0 1px 4px rgba(0, 0, 0, 0.72)',
                    }}
                    className="font-bold whitespace-nowrap leading-none pointer-events-none"
                  >
                    {watermark.text}
                  </span>
                )}

                {onChangeWatermarkScale && (
                  <button
                    type="button"
                    aria-label={t('imgWmResizeAria')}
                    onPointerDown={(e) => startPointerDrag('wm-resize', e)}
                    className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-full bg-[var(--accent)] border border-[var(--accent-text)] cursor-nwse-resize opacity-85 group-hover:opacity-100"
                  />
                )}
              </div>
            )}

            {/* Crop frame corner handles */}
            {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => (
              <button
                key={corner}
                type="button"
                aria-label={corner}
                onPointerDown={(e) => startPointerDrag(corner, e)}
                className={
                  corner === 'nw'
                    ? 'absolute -top-2 -left-2 w-4 h-4 rounded-sm bg-[var(--accent)] border border-[var(--accent-text)] cursor-nwse-resize z-20'
                    : corner === 'ne'
                      ? 'absolute -top-2 -right-2 w-4 h-4 rounded-sm bg-[var(--accent)] border border-[var(--accent-text)] cursor-nesw-resize z-20'
                      : corner === 'sw'
                        ? 'absolute -bottom-2 -left-2 w-4 h-4 rounded-sm bg-[var(--accent)] border border-[var(--accent-text)] cursor-nesw-resize z-20'
                        : 'absolute -bottom-2 -right-2 w-4 h-4 rounded-sm bg-[var(--accent)] border border-[var(--accent-text)] cursor-nwse-resize z-20'
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
