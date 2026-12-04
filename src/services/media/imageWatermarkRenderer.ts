export type WatermarkMode = 'text' | 'image';
export type WatermarkApplyMode = 'batch' | 'single';
export type WatermarkMaxWidthPx = null | 160 | 240 | 360 | 512;

export interface WatermarkConfig {
  enabled: boolean;
  applyMode: WatermarkApplyMode;
  mode: WatermarkMode;
  text: string;
  textColor: string;
  imageDataUrl: string | null;
  imageName: string | null;
  /** Normalized 0..1 position inside the final output frame */
  posX: number;
  posY: number;
  /** Width / scale percentage relative to output frame (5..60) */
  scalePct: number;
  /** Optional max pixel width cap before baking into final image */
  maxWidthPx: WatermarkMaxWidthPx;
  /** Opacity percentage (10..100) */
  opacityPct: number;
}

export const DEFAULT_WATERMARK_CONFIG: WatermarkConfig = {
  enabled: false,
  applyMode: 'batch',
  mode: 'text',
  text: '',
  textColor: '#ffffff',
  imageDataUrl: null,
  imageName: null,
  posX: 0.86,
  posY: 0.9,
  scalePct: 18,
  maxWidthPx: null,
  opacityPct: 75,
};

export function hasActiveWatermark(config?: WatermarkConfig | null): config is WatermarkConfig {
  if (!config || !config.enabled) return false;
  if (config.mode === 'text') {
    return config.text.trim().length > 0;
  }
  return Boolean(config.imageDataUrl);
}

export function clampWatermarkPos(val: number): number {
  if (!Number.isFinite(val)) return 0.5;
  return Math.min(0.98, Math.max(0.02, Math.round(val * 1000) / 1000));
}

export function computeEffectiveStampWidthPx(
  outW: number,
  scalePct: number,
  maxWidthPx: WatermarkMaxWidthPx
): number {
  const pctWidth = Math.max(16, Math.round(outW * (Math.min(60, Math.max(5, scalePct)) / 100)));
  if (maxWidthPx && maxWidthPx > 0) {
    return Math.min(pctWidth, maxWidthPx, Math.max(16, outW - 12));
  }
  return pctWidth;
}

function loadImageFromUrl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode watermark stamp image'));
    img.src = src;
  });
}

/**
 * Prepares an uploaded stamp file (SVG, PNG, WebP, JPG) as a compact DataURL
 * suitable for crisp Canvas rendering and persistent localStorage preferences.
 */
export async function prepareWatermarkImageDataUrl(file: File): Promise<{
  dataUrl: string;
  name: string;
}> {
  const isSvg =
    file.type === 'image/svg+xml' ||
    file.name.toLowerCase().endsWith('.svg');

  if (isSvg) {
    const svgText = await file.text();
    const cleaned = svgText
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .trim();
    if (!cleaned.toLowerCase().includes('<svg')) {
      throw new Error('Invalid SVG file');
    }
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cleaned)}`;
    return { dataUrl: encoded, name: file.name || 'stamp.svg' };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageFromUrl(objectUrl);
    const maxStampSide = 1024;
    const natW = Math.max(1, img.naturalWidth || img.width || 1);
    const natH = Math.max(1, img.naturalHeight || img.height || 1);
    const scale = Math.min(1, maxStampSide / Math.max(natW, natH));
    const targetW = Math.max(1, Math.round(natW * scale));
    const targetH = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context is unavailable');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Encode stamp as PNG to guarantee full alpha transparency support
    const dataUrl = canvas.toDataURL('image/png');
    return { dataUrl, name: file.name || 'stamp.png' };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function renderWatermarkOnContext(
  ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
  outW: number,
  outH: number,
  config?: WatermarkConfig | null
): Promise<void> {
  if (!hasActiveWatermark(config)) return;

  const opacity = Math.min(1, Math.max(0.1, config.opacityPct / 100));
  const scaleRatio = Math.min(0.6, Math.max(0.05, config.scalePct / 100));
  const pad = Math.max(6, Math.round(Math.min(outW, outH) * 0.02));

  ctx.save();
  ctx.globalAlpha = opacity;

  try {
    if (config.mode === 'text') {
      const label = config.text.trim();
      if (!label) return;

      const baseDim = Math.min(outW, outH);
      let fontSize = Math.max(12, Math.round(baseDim * scaleRatio * 0.28));
      ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Manrope", system-ui, -apple-system, sans-serif`;
      let metrics = ctx.measureText(label);

      const widthCapFromPx = config.maxWidthPx && config.maxWidthPx > 0 ? config.maxWidthPx : outW;
      const maxAllowedWidth = Math.max(
        40,
        Math.min(outW - pad * 2, widthCapFromPx, outW * Math.max(scaleRatio * 1.4, 0.25))
      );
      if (metrics.width > maxAllowedWidth && metrics.width > 0) {
        fontSize = Math.max(11, Math.floor(fontSize * (maxAllowedWidth / metrics.width)));
        ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Manrope", system-ui, -apple-system, sans-serif`;
        metrics = ctx.measureText(label);
      }

      const boxW = metrics.width;
      const boxH = fontSize * 1.15;

      const minCx = Math.min(outW / 2, boxW / 2 + pad);
      const maxCx = Math.max(outW / 2, outW - boxW / 2 - pad);
      const minCy = Math.min(outH / 2, boxH / 2 + pad);
      const maxCy = Math.max(outH / 2, outH - boxH / 2 - pad);

      const cx = Math.min(maxCx, Math.max(minCx, config.posX * outW));
      const cy = Math.min(maxCy, Math.max(minCy, config.posY * outH));

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = Math.max(2, Math.round(fontSize * 0.18));
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.max(1, Math.round(fontSize * 0.06));
      ctx.fillStyle = config.textColor || '#ffffff';
      ctx.fillText(label, cx, cy);
      return;
    }

    if (config.mode === 'image' && config.imageDataUrl) {
      const img = await loadImageFromUrl(config.imageDataUrl);
      const natW = Math.max(1, img.naturalWidth || img.width || 1);
      const natH = Math.max(1, img.naturalHeight || img.height || 1);

      let drawW = computeEffectiveStampWidthPx(outW, config.scalePct, config.maxWidthPx);
      let drawH = Math.max(16, Math.round(drawW * (natH / natW)));

      const maxH = Math.max(24, outH - pad * 2);
      if (drawH > maxH) {
        const shrink = maxH / drawH;
        drawH = Math.round(drawH * shrink);
        drawW = Math.round(drawW * shrink);
      }

      const minCx = Math.min(outW / 2, drawW / 2 + pad);
      const maxCx = Math.max(outW / 2, outW - drawW / 2 - pad);
      const minCy = Math.min(outH / 2, drawH / 2 + pad);
      const maxCy = Math.max(outH / 2, outH - drawH / 2 - pad);

      const cx = Math.min(maxCx, Math.max(minCx, config.posX * outW));
      const cy = Math.min(maxCy, Math.max(minCy, config.posY * outH));

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
      ctx.shadowBlur = Math.max(2, Math.round(Math.min(drawW, drawH) * 0.04));
      ctx.drawImage(img, Math.round(cx - drawW / 2), Math.round(cy - drawH / 2), drawW, drawH);
    }
  } finally {
    ctx.restore();
  }
}
