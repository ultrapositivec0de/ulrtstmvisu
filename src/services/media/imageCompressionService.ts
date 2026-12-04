import {
  detectMagicMimeFromBlob,
  extractFileExtension,
  replaceFileExtension,
  STEEM_ACCEPTED_MIME_TYPES,
  type ImageFormatInspection,
} from './imageFormatGuard';
import {
  hasActiveWatermark,
  renderWatermarkOnContext,
  type WatermarkConfig,
} from './imageWatermarkRenderer';

export type CompressionOutputFormat = 'original' | 'image/webp' | 'image/jpeg' | 'image/png';
export type MaxImageDimension = null | 2560 | 2048 | 1600 | 1200;
export type CropAspectRatioPreset = 'free' | '16:9' | '4:3' | '1:1';

export interface NormalizedCropRect {
  x: number; // 0..1
  y: number; // 0..1
  width: number; // >0..1
  height: number; // >0..1
}

export interface ImageOptimizeTransform {
  outputFormat: CompressionOutputFormat;
  quality: number; // 60..98 (percent)
  maxDimension: MaxImageDimension;
  rotationDeg: 0 | 90 | 180 | 270;
  cropRect: NormalizedCropRect | null;
  watermark?: WatermarkConfig;
  /** Adaptively steps down lossy quality if encoded result exceeds original size */
  adaptiveSizeGuard?: boolean;
}

export interface ImageOptimizeResult {
  file: File;
  originalFile: File;
  originalWidth: number;
  originalHeight: number;
  outputWidth: number;
  outputHeight: number;
  originalSize: number;
  outputSize: number;
  savedBytes: number;
  savedPercent: number;
  targetMime: string;
  isLargerThanOriginal: boolean;
  wasGeometryModified: boolean;
  wasUnsupportedSource: boolean;
  keptOriginalUntouched: boolean;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

export interface DecodedBitmapSource {
  width: number;
  height: number;
  bitmap?: ImageBitmap;
  imageEl?: HTMLImageElement;
  objectUrl?: string;
  close: () => void;
}

export async function decodeImageSource(file: File | Blob): Promise<DecodedBitmapSource> {
  if (typeof createImageBitmap === 'function' && file.type !== 'image/svg+xml') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: Math.max(1, bitmap.width),
        height: Math.max(1, bitmap.height),
        bitmap,
        close: () => {
          try {
            bitmap.close();
          } catch {
            // ignore close error
          }
        },
      };
    } catch {
      // fallback to HTMLImageElement
    }
  }

  return new Promise<DecodedBitmapSource>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: Math.max(1, img.naturalWidth || img.width || 1),
        height: Math.max(1, img.naturalHeight || img.height || 1),
        imageEl: img,
        objectUrl,
        close: () => {
          URL.revokeObjectURL(objectUrl);
        },
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image'));
    };
    img.src = objectUrl;
  });
}

function createCanvasSurface(width: number, height: number): {
  canvas: OffscreenCanvas | HTMLCanvasElement;
  ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
  isOffscreen: boolean;
} {
  if (typeof OffscreenCanvas !== 'undefined') {
    const offscreen = new OffscreenCanvas(width, height);
    const ctx = offscreen.getContext('2d');
    if (ctx) {
      return { canvas: offscreen, ctx, isOffscreen: true };
    }
  }
  const htmlCanvas = document.createElement('canvas');
  htmlCanvas.width = width;
  htmlCanvas.height = height;
  const ctx = htmlCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable');
  }
  return { canvas: htmlCanvas, ctx, isOffscreen: false };
}

async function encodeSurfaceToBlob(
  surface: { canvas: OffscreenCanvas | HTMLCanvasElement; isOffscreen: boolean },
  mime: string,
  qualityFloat: number
): Promise<Blob> {
  if (surface.isOffscreen && 'convertToBlob' in surface.canvas) {
    return (surface.canvas as OffscreenCanvas).convertToBlob({
      type: mime,
      quality: mime === 'image/png' ? undefined : qualityFloat,
    });
  }

  return new Promise<Blob>((resolve, reject) => {
    (surface.canvas as HTMLCanvasElement).toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error(`Canvas encoding failed for ${mime}`));
      },
      mime,
      mime === 'image/png' ? undefined : qualityFloat
    );
  });
}

export function isCropRectModified(cropRect: NormalizedCropRect | null): boolean {
  if (!cropRect) return false;
  return (
    Math.abs(cropRect.x) > 0.002 ||
    Math.abs(cropRect.y) > 0.002 ||
    Math.abs(cropRect.width - 1) > 0.002 ||
    Math.abs(cropRect.height - 1) > 0.002
  );
}

export function computeAspectCropRect(
  imageWidth: number,
  imageHeight: number,
  preset: CropAspectRatioPreset
): NormalizedCropRect | null {
  if (preset === 'free' || imageWidth <= 0 || imageHeight <= 0) return null;
  const imgRatio = imageWidth / imageHeight;
  const targetRatio =
    preset === '16:9' ? 16 / 9 : preset === '4:3' ? 4 / 3 : 1;

  let width = 1;
  let height = 1;
  if (imgRatio > targetRatio) {
    width = targetRatio / imgRatio;
  } else {
    height = imgRatio / targetRatio;
  }
  return {
    x: (1 - width) / 2,
    y: (1 - height) / 2,
    width,
    height,
  };
}

async function resolveTargetMime(
  file: File,
  requested: CompressionOutputFormat,
  inspection?: ImageFormatInspection
): Promise<{ targetMime: string; wasUnsupportedSource: boolean }> {
  const detectedMime = inspection?.detectedMime ?? (await detectMagicMimeFromBlob(file));
  const declaredMime = (file.type || '').toLowerCase().split(';')[0].trim();
  const ext = extractFileExtension(file.name);
  const sourceMime = detectedMime || declaredMime || EXT_TO_MIME[ext] || '';
  const isSourceAccepted =
    (STEEM_ACCEPTED_MIME_TYPES as readonly string[]).includes(sourceMime) &&
    inspection?.status !== 'unsupported_format';

  if (requested !== 'original') {
    return { targetMime: requested, wasUnsupportedSource: !isSourceAccepted };
  }

  if (isSourceAccepted) {
    // Re-encoding a GIF onto canvas cannot preserve animation; fallback to PNG when user forces re-encode
    if (sourceMime === 'image/gif') {
      return { targetMime: 'image/gif', wasUnsupportedSource: false };
    }
    return { targetMime: sourceMime, wasUnsupportedSource: false };
  }

  // Unsupported format (HEIC/AVIF/BMP/TIFF/SVG) with 'original' -> auto-pick clean accepted format
  const safeFallback =
    sourceMime === 'image/svg+xml' ? 'image/png' : 'image/webp';
  return { targetMime: safeFallback, wasUnsupportedSource: true };
}

export async function processImageWithTransform(
  file: File,
  transform: ImageOptimizeTransform,
  inspection?: ImageFormatInspection
): Promise<ImageOptimizeResult> {
  const { targetMime, wasUnsupportedSource } = await resolveTargetMime(
    file,
    transform.outputFormat,
    inspection
  );

  const hasCrop = isCropRectModified(transform.cropRect);
  const hasRotation = transform.rotationDeg !== 0;
  const watermarkActive = hasActiveWatermark(transform.watermark);

  const decoded = await decodeImageSource(file);
  try {
    const srcW = decoded.width;
    const srcH = decoded.height;
    const isQuarterTurn = transform.rotationDeg === 90 || transform.rotationDeg === 270;
    const rotatedW = isQuarterTurn ? srcH : srcW;
    const rotatedH = isQuarterTurn ? srcW : srcH;

    // 1. Determine crop in rotated space
    const crop = transform.cropRect ?? { x: 0, y: 0, width: 1, height: 1 };
    const cropPxX = Math.max(0, Math.min(rotatedW - 1, Math.round(crop.x * rotatedW)));
    const cropPxY = Math.max(0, Math.min(rotatedH - 1, Math.round(crop.y * rotatedH)));
    const cropPxW = Math.max(1, Math.min(rotatedW - cropPxX, Math.round(crop.width * rotatedW)));
    const cropPxH = Math.max(1, Math.min(rotatedH - cropPxY, Math.round(crop.height * rotatedH)));

    // 2. Apply maxDimension proportional scale without upscaling
    let outW = cropPxW;
    let outH = cropPxH;
    if (transform.maxDimension && Math.max(cropPxW, cropPxH) > transform.maxDimension) {
      const ratio = transform.maxDimension / Math.max(cropPxW, cropPxH);
      outW = Math.max(1, Math.round(cropPxW * ratio));
      outH = Math.max(1, Math.round(cropPxH * ratio));
    }

    const wasResized = outW !== rotatedW || outH !== rotatedH;
    const wasGeometryModified = hasCrop || hasRotation || wasResized;

    // Preserve animated GIFs untouched if user kept format as 'original' and did not modify geometry or add watermark
    if (
      targetMime === 'image/gif' &&
      transform.outputFormat === 'original' &&
      !wasGeometryModified &&
      !wasUnsupportedSource &&
      !watermarkActive
    ) {
      return {
        file,
        originalFile: file,
        originalWidth: srcW,
        originalHeight: srcH,
        outputWidth: srcW,
        outputHeight: srcH,
        originalSize: file.size,
        outputSize: file.size,
        savedBytes: 0,
        savedPercent: 0,
        targetMime,
        isLargerThanOriginal: false,
        wasGeometryModified: false,
        wasUnsupportedSource: false,
        keptOriginalUntouched: true,
      };
    }

    // Check lossless extension rename without re-encoding if user chose 'original' and nothing changed
    if (
      transform.outputFormat === 'original' &&
      !wasGeometryModified &&
      !wasUnsupportedSource &&
      !watermarkActive &&
      inspection?.status === 'ok'
    ) {
      return {
        file,
        originalFile: file,
        originalWidth: srcW,
        originalHeight: srcH,
        outputWidth: srcW,
        outputHeight: srcH,
        originalSize: file.size,
        outputSize: file.size,
        savedBytes: 0,
        savedPercent: 0,
        targetMime,
        isLargerThanOriginal: false,
        wasGeometryModified: false,
        wasUnsupportedSource: false,
        keptOriginalUntouched: true,
      };
    }

    // If PNG/WebP was requested on a GIF, encode PNG/WebP via canvas
    const encodeMime = targetMime === 'image/gif' ? 'image/png' : targetMime;

    // Step A: draw rotated full image if rotated, or draw directly if rotationDeg === 0
    const drawable: CanvasImageSource = (decoded.bitmap || decoded.imageEl)!;
    let sourceForCrop: CanvasImageSource = drawable;
    let cleanupRotated: (() => void) | null = null;

    if (hasRotation) {
      const rotSurface = createCanvasSurface(rotatedW, rotatedH);
      rotSurface.ctx.save();
      rotSurface.ctx.translate(rotatedW / 2, rotatedH / 2);
      rotSurface.ctx.rotate((transform.rotationDeg * Math.PI) / 180);
      rotSurface.ctx.drawImage(drawable, -srcW / 2, -srcH / 2);
      rotSurface.ctx.restore();
      sourceForCrop = rotSurface.canvas as CanvasImageSource;
      cleanupRotated = () => {
        if (!rotSurface.isOffscreen) {
          (rotSurface.canvas as HTMLCanvasElement).width = 0;
          (rotSurface.canvas as HTMLCanvasElement).height = 0;
        }
      };
    }

    const outSurface = createCanvasSurface(outW, outH);
    try {
      if (encodeMime === 'image/jpeg') {
        outSurface.ctx.fillStyle = '#ffffff';
        outSurface.ctx.fillRect(0, 0, outW, outH);
      }
      outSurface.ctx.imageSmoothingEnabled = true;
      outSurface.ctx.imageSmoothingQuality = 'high';
      outSurface.ctx.drawImage(
        sourceForCrop,
        cropPxX,
        cropPxY,
        cropPxW,
        cropPxH,
        0,
        0,
        outW,
        outH
      );

      if (watermarkActive) {
        await renderWatermarkOnContext(outSurface.ctx, outW, outH, transform.watermark);
      }

      const clampedPct = Math.min(98, Math.max(60, transform.quality));
      let blob = await encodeSurfaceToBlob(outSurface, encodeMime, clampedPct / 100);

      // Adaptive anti-bloat step-down for lossy formats (JPEG / WebP) when output exceeds input size
      const shouldStepDownLossy =
        transform.adaptiveSizeGuard !== false &&
        (encodeMime === 'image/webp' || encodeMime === 'image/jpeg') &&
        blob.size > file.size * 0.98 &&
        clampedPct > 62;

      if (shouldStepDownLossy) {
        const candidatePcts = Array.from(
          new Set([
            Math.max(60, Math.round(clampedPct * 0.85)),
            Math.max(60, Math.round(clampedPct * 0.72)),
            60,
          ])
        ).filter((pct) => pct < clampedPct);

        for (const nextPct of candidatePcts) {
          const candidateBlob = await encodeSurfaceToBlob(outSurface, encodeMime, nextPct / 100);
          if (candidateBlob.size < blob.size) {
            blob = candidateBlob;
          }
          if (blob.size <= file.size * 0.96) {
            break;
          }
        }
      }

      const nextExt = MIME_TO_EXT[encodeMime] || 'webp';
      const nextName = replaceFileExtension(file.name, nextExt);
      const processedFile = new File([blob], nextName, {
        type: encodeMime,
        lastModified: file.lastModified || Date.now(),
      });

      const savedBytes = file.size - processedFile.size;
      const savedPercent = file.size > 0 ? Math.round((savedBytes / file.size) * 1000) / 10 : 0;
      const isLargerThanOriginal =
        processedFile.size > file.size &&
        !wasGeometryModified &&
        !wasUnsupportedSource &&
        !watermarkActive;

      return {
        file: processedFile,
        originalFile: file,
        originalWidth: rotatedW,
        originalHeight: rotatedH,
        outputWidth: outW,
        outputHeight: outH,
        originalSize: file.size,
        outputSize: processedFile.size,
        savedBytes,
        savedPercent,
        targetMime: encodeMime,
        isLargerThanOriginal,
        wasGeometryModified,
        wasUnsupportedSource,
        keptOriginalUntouched: false,
      };
    } finally {
      cleanupRotated?.();
      if (!outSurface.isOffscreen) {
        (outSurface.canvas as HTMLCanvasElement).width = 0;
        (outSurface.canvas as HTMLCanvasElement).height = 0;
      }
    }
  } finally {
    decoded.close();
  }
}

export async function processImageBatchWithTransforms(
  inspections: ImageFormatInspection[],
  perFileTransforms: Record<number, ImageOptimizeTransform>,
  fallbackTransform: ImageOptimizeTransform,
  onProgress?: (current: number, total: number, fileName: string) => void
): Promise<File[]> {
  const results: File[] = [];
  let singleWatermarkUsed = false;
  for (let i = 0; i < inspections.length; i++) {
    const inspection = inspections[i];
    onProgress?.(i + 1, inspections.length, inspection.file.name);
    const hasExplicitTransform = Boolean(perFileTransforms[inspection.index]);
    const rawTransform = perFileTransforms[inspection.index] || fallbackTransform;

    let effectiveTransform: ImageOptimizeTransform = rawTransform;
    if (
      inspections.length > 1 &&
      rawTransform.watermark?.enabled &&
      rawTransform.watermark?.applyMode === 'single'
    ) {
      const shouldDisable =
        singleWatermarkUsed || (!hasExplicitTransform && i > 0);
      if (shouldDisable) {
        effectiveTransform = {
          ...rawTransform,
          watermark: { ...rawTransform.watermark, enabled: false },
        };
      } else {
        singleWatermarkUsed = true;
      }
    }

    const result = await processImageWithTransform(inspection.file, effectiveTransform, inspection);
    // Bloat protection: if size increased without geometry edits or watermark or unsupported source conversion, keep original
    if (
      result.isLargerThanOriginal &&
      inspection.status === 'ok' &&
      !hasActiveWatermark(effectiveTransform.watermark)
    ) {
      results.push(result.originalFile);
    } else {
      results.push(result.file);
    }
  }
  return results;
}
