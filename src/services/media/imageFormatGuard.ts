export const STEEM_ACCEPTED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif'] as const;
export const STEEM_ACCEPTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
] as const;

export type ConvertibleTargetFormat = 'image/webp' | 'image/jpeg' | 'image/png';

export type ImageIssueKind = 'ok' | 'unsupported_format' | 'extension_mismatch';
export type ImageIssueReason = 'ok' | 'unsupportedExt' | 'mismatchExt' | 'missingExt';

export interface ImageFormatInspection {
  index: number;
  file: File;
  filenameExt: string;
  declaredMime: string;
  detectedMime: string | null;
  status: ImageIssueKind;
  reason: ImageIssueReason;
  recommendedFormat: ConvertibleTargetFormat;
}

const MIME_TO_CANONICAL_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/tiff': 'tiff',
  'image/avif': 'avif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/svg+xml': 'svg',
};

const EXT_TO_ACCEPTED_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function extractFileExtension(fileName: string): string {
  const clean = (fileName || '').split('?')[0].split('#')[0].trim();
  const dotIdx = clean.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx >= clean.length - 1) return '';
  return clean.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function replaceFileExtension(fileName: string, newExt: string): string {
  const clean = (fileName || 'image').trim() || 'image';
  const dotIdx = clean.lastIndexOf('.');
  const base = dotIdx > 0 ? clean.slice(0, dotIdx) : clean;
  return `${base}.${newExt.replace(/^\./, '')}`;
}

export async function detectMagicMimeFromBlob(blob: Blob): Promise<string | null> {
  try {
    const slice = blob.slice(0, 64);
    const buffer = await slice.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 4) return null;

    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return 'image/jpeg';
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      return 'image/png';
    }
    // GIF: GIF8
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
      return 'image/gif';
    }
    // WebP: RIFF....WEBP
    if (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return 'image/webp';
    }
    // BMP: BM
    if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
      return 'image/bmp';
    }
    // TIFF: II*\0 or MM\0*
    if (
      (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00) ||
      (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a)
    ) {
      return 'image/tiff';
    }
    // ISOBMFF (AVIF / HEIC / HEIF): offset 4 == 'ftyp'
    if (
      bytes.length >= 12 &&
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70
    ) {
      const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]).toLowerCase();
      if (brand === 'avif' || brand === 'avis') return 'image/avif';
      if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].includes(brand)) return 'image/heic';
    }
    // SVG XML text check
    const headText = new TextDecoder('utf-8', { fatal: false }).decode(bytes).trim().toLowerCase();
    if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
      return 'image/svg+xml';
    }
  } catch {
    // ignore magic byte read errors
  }
  return null;
}

export async function inspectImageFile(file: File, index: number): Promise<ImageFormatInspection> {
  const filenameExt = extractFileExtension(file.name);
  const declaredMime = (file.type || '').toLowerCase().split(';')[0].trim();
  const detectedMime = await detectMagicMimeFromBlob(file);
  const effectiveMime = detectedMime || declaredMime;

  const isExtAccepted = (STEEM_ACCEPTED_EXTENSIONS as readonly string[]).includes(filenameExt);
  const expectedMimeForExt = EXT_TO_ACCEPTED_MIME[filenameExt] || '';
  const isEffectiveMimeAccepted = (STEEM_ACCEPTED_MIME_TYPES as readonly string[]).includes(effectiveMime);

  const recommendedFormat: ConvertibleTargetFormat =
    effectiveMime === 'image/png' || effectiveMime === 'image/svg+xml'
      ? 'image/png'
      : 'image/webp';

  if (!filenameExt) {
    return {
      index,
      file,
      filenameExt,
      declaredMime,
      detectedMime,
      status: isEffectiveMimeAccepted ? 'extension_mismatch' : 'unsupported_format',
      reason: 'missingExt',
      recommendedFormat,
    };
  }

  if (!isExtAccepted) {
    return {
      index,
      file,
      filenameExt,
      declaredMime,
      detectedMime,
      status: isEffectiveMimeAccepted ? 'extension_mismatch' : 'unsupported_format',
      reason: isEffectiveMimeAccepted ? 'mismatchExt' : 'unsupportedExt',
      recommendedFormat,
    };
  }

  // Filename extension is accepted, verify binary content does not conflict
  if (effectiveMime && expectedMimeForExt && effectiveMime !== expectedMimeForExt) {
    return {
      index,
      file,
      filenameExt,
      declaredMime,
      detectedMime,
      status: isEffectiveMimeAccepted ? 'extension_mismatch' : 'unsupported_format',
      reason: isEffectiveMimeAccepted ? 'mismatchExt' : 'unsupportedExt',
      recommendedFormat,
    };
  }

  return {
    index,
    file,
    filenameExt,
    declaredMime,
    detectedMime,
    status: 'ok',
    reason: 'ok',
    recommendedFormat,
  };
}

export async function inspectImageFilesBatch(files: File[]): Promise<ImageFormatInspection[]> {
  return Promise.all(files.map((file, index) => inspectImageFile(file, index)));
}

async function decodeImageToCanvas(file: File): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable');
  }

  if (typeof createImageBitmap === 'function' && file.type !== 'image/svg+xml') {
    try {
      const bitmap = await createImageBitmap(file);
      canvas.width = Math.max(1, bitmap.width);
      canvas.height = Math.max(1, bitmap.height);
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      return canvas;
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        canvas.width = Math.max(1, img.naturalWidth || img.width || 1);
        canvas.height = Math.max(1, img.naturalHeight || img.height || 1);
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(objectUrl);
        resolve(canvas);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Browser cannot decode ${file.name || 'image'}`));
    };
    img.src = objectUrl;
  });
}

export async function convertImageFileFormat(
  file: File,
  targetMime: ConvertibleTargetFormat,
  quality = 0.9
): Promise<File> {
  const decodedCanvas = await decodeImageToCanvas(file);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = decodedCanvas.width;
  outCanvas.height = decodedCanvas.height;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Canvas 2D context is unavailable');
  }

  // Fill white matte before JPEG encoding so alpha transparency does not turn black
  if (targetMime === 'image/jpeg') {
    outCtx.fillStyle = '#ffffff';
    outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
  }
  outCtx.drawImage(decodedCanvas, 0, 0);

  const clampedQuality = Math.min(0.98, Math.max(0.55, quality));
  const blob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error(`Encoding to ${targetMime} failed`));
      },
      targetMime,
      targetMime === 'image/png' ? undefined : clampedQuality
    );
  });

  const nextExt = MIME_TO_CANONICAL_EXT[targetMime] || 'webp';
  const nextName = replaceFileExtension(file.name, nextExt);
  return new File([blob], nextName, {
    type: targetMime,
    lastModified: file.lastModified || Date.now(),
  });
}

export interface BatchConvertImagesOptions {
  targetMime: ConvertibleTargetFormat;
  quality: number;
  compressAllFiles: boolean;
  onProgress?: (current: number, total: number, fileName: string) => void;
}

export interface BatchConvertImagesResult {
  files: File[];
  convertedCount: number;
  failed: Array<{ name: string; error: string }>;
}

export async function batchConvertImages(
  inspections: ImageFormatInspection[],
  options: BatchConvertImagesOptions
): Promise<BatchConvertImagesResult> {
  const outputFiles: File[] = [];
  const failed: Array<{ name: string; error: string }> = [];
  let convertedCount = 0;

  const targetsCount = inspections.filter(
    (item) => options.compressAllFiles || item.status !== 'ok'
  ).length;
  let processedTargets = 0;

  for (const item of inspections) {
    const shouldProcess = options.compressAllFiles || item.status !== 'ok';
    if (!shouldProcess) {
      outputFiles.push(item.file);
      continue;
    }

    processedTargets++;
    options.onProgress?.(processedTargets, Math.max(1, targetsCount), item.file.name);

    // Preserve animated GIFs untouched unless user explicitly uploaded an invalid/broken file
    const effectiveMime = item.detectedMime || item.declaredMime;
    if (
      item.status === 'ok' &&
      effectiveMime === 'image/gif' &&
      options.compressAllFiles
    ) {
      outputFiles.push(item.file);
      continue;
    }

    // Zero-loss extension rename when file content is already accepted & user didn't ask to re-compress all
    if (
      !options.compressAllFiles &&
      item.status === 'extension_mismatch' &&
      item.detectedMime &&
      (STEEM_ACCEPTED_MIME_TYPES as readonly string[]).includes(item.detectedMime) &&
      item.detectedMime === options.targetMime
    ) {
      const ext = MIME_TO_CANONICAL_EXT[item.detectedMime] || 'jpg';
      const renamed = new File([item.file], replaceFileExtension(item.file.name, ext), {
        type: item.detectedMime,
        lastModified: item.file.lastModified || Date.now(),
      });
      outputFiles.push(renamed);
      convertedCount++;
      continue;
    }

    try {
      const converted = await convertImageFileFormat(
        item.file,
        options.targetMime,
        options.quality
      );
      outputFiles.push(converted);
      convertedCount++;
    } catch (err: any) {
      failed.push({
        name: item.file.name,
        error: err?.message || 'Conversion failed',
      });
      outputFiles.push(item.file);
    }
  }

  return {
    files: outputFiles,
    convertedCount,
    failed,
  };
}
