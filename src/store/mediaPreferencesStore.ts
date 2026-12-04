import { create } from 'zustand';
import type {
  CompressionOutputFormat,
  MaxImageDimension,
} from '../services/media/imageCompressionService';
import {
  clampWatermarkPos,
  DEFAULT_WATERMARK_CONFIG,
  type WatermarkApplyMode,
  type WatermarkConfig,
  type WatermarkMaxWidthPx,
} from '../services/media/imageWatermarkRenderer';

const STORAGE_KEY = 'steem_media_preferences_v1';

export interface MediaPreferencesState {
  isCompressionEnabled: boolean;
  /** When true, applies configured optimization & watermark profile silently across queue before upload starts */
  autoApplyWithoutPreview: boolean;
  /** Adaptively steps down lossy quality if watermark/compression inflates size above original */
  smartAntiBloatCompression: boolean;
  outputFormat: CompressionOutputFormat;
  quality: number; // 60..98
  maxDimension: MaxImageDimension;
  watermark: WatermarkConfig;
  setCompressionEnabled: (enabled: boolean) => void;
  toggleCompressionEnabled: () => void;
  setAutoApplyWithoutPreview: (autoApply: boolean) => void;
  setSmartAntiBloatCompression: (enabled: boolean) => void;
  setOutputFormat: (format: CompressionOutputFormat) => void;
  setQuality: (quality: number) => void;
  setMaxDimension: (maxDimension: MaxImageDimension) => void;
  setWatermark: (patch: Partial<WatermarkConfig>) => void;
  toggleWatermarkEnabled: () => void;
  resetWatermarkDefaults: () => void;
}

interface PersistedPrefs {
  isCompressionEnabled: boolean;
  autoApplyWithoutPreview: boolean;
  smartAntiBloatCompression: boolean;
  outputFormat: CompressionOutputFormat;
  quality: number;
  maxDimension: MaxImageDimension;
  watermark: WatermarkConfig;
}

const DEFAULT_PREFS: PersistedPrefs = {
  isCompressionEnabled: false, // STRICT OPT-IN: always OFF by default
  autoApplyWithoutPreview: false,
  smartAntiBloatCompression: true,
  outputFormat: 'image/webp',
  quality: 84,
  maxDimension: null,
  watermark: DEFAULT_WATERMARK_CONFIG,
};

function sanitizeWatermarkConfig(raw: any): WatermarkConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_WATERMARK_CONFIG };
  const mode = raw.mode === 'image' ? 'image' : 'text';
  const applyMode: WatermarkApplyMode = raw.applyMode === 'single' ? 'single' : 'batch';
  const scaleRaw = Number(raw.scalePct);
  const opacityRaw = Number(raw.opacityPct);
  const maxWidthRaw = raw.maxWidthPx;
  const maxWidthPx: WatermarkMaxWidthPx =
    maxWidthRaw === 160 || maxWidthRaw === 240 || maxWidthRaw === 360 || maxWidthRaw === 512
      ? maxWidthRaw
      : null;

  return {
    enabled: Boolean(raw.enabled),
    applyMode,
    mode,
    text: typeof raw.text === 'string' ? raw.text.slice(0, 80) : DEFAULT_WATERMARK_CONFIG.text,
    textColor:
      typeof raw.textColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(raw.textColor)
        ? raw.textColor
        : DEFAULT_WATERMARK_CONFIG.textColor,
    imageDataUrl:
      typeof raw.imageDataUrl === 'string' && raw.imageDataUrl.startsWith('data:image/')
        ? raw.imageDataUrl
        : null,
    imageName: typeof raw.imageName === 'string' ? raw.imageName : null,
    posX: clampWatermarkPos(typeof raw.posX === 'number' ? raw.posX : DEFAULT_WATERMARK_CONFIG.posX),
    posY: clampWatermarkPos(typeof raw.posY === 'number' ? raw.posY : DEFAULT_WATERMARK_CONFIG.posY),
    scalePct: Number.isFinite(scaleRaw) ? Math.min(60, Math.max(5, Math.round(scaleRaw))) : DEFAULT_WATERMARK_CONFIG.scalePct,
    maxWidthPx,
    opacityPct: Number.isFinite(opacityRaw) ? Math.min(100, Math.max(10, Math.round(opacityRaw))) : DEFAULT_WATERMARK_CONFIG.opacityPct,
  };
}

function loadInitialPrefs(): PersistedPrefs {
  if (typeof localStorage === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    const format: CompressionOutputFormat =
      parsed?.outputFormat === 'original' ||
      parsed?.outputFormat === 'image/webp' ||
      parsed?.outputFormat === 'image/jpeg' ||
      parsed?.outputFormat === 'image/png'
        ? parsed.outputFormat
        : DEFAULT_PREFS.outputFormat;

    const qualityRaw = Number(parsed?.quality);
    const quality = Number.isFinite(qualityRaw)
      ? Math.min(98, Math.max(60, Math.round(qualityRaw)))
      : DEFAULT_PREFS.quality;

    const dimRaw = parsed?.maxDimension;
    const maxDimension: MaxImageDimension =
      dimRaw === 2560 || dimRaw === 2048 || dimRaw === 1600 || dimRaw === 1200
        ? dimRaw
        : null;

    return {
      isCompressionEnabled: Boolean(parsed?.isCompressionEnabled),
      autoApplyWithoutPreview: Boolean(parsed?.autoApplyWithoutPreview),
      smartAntiBloatCompression:
        typeof parsed?.smartAntiBloatCompression === 'boolean'
          ? parsed.smartAntiBloatCompression
          : true,
      outputFormat: format,
      quality,
      maxDimension,
      watermark: sanitizeWatermarkConfig(parsed?.watermark),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(state: MediaPreferencesState): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const payload: PersistedPrefs = {
      isCompressionEnabled: state.isCompressionEnabled,
      autoApplyWithoutPreview: state.autoApplyWithoutPreview,
      smartAntiBloatCompression: state.smartAntiBloatCompression,
      outputFormat: state.outputFormat,
      quality: state.quality,
      maxDimension: state.maxDimension,
      watermark: state.watermark,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

const initialPrefs = loadInitialPrefs();

export const useMediaPreferencesStore = create<MediaPreferencesState>((set, get) => ({
  isCompressionEnabled: initialPrefs.isCompressionEnabled,
  autoApplyWithoutPreview: initialPrefs.autoApplyWithoutPreview,
  smartAntiBloatCompression: initialPrefs.smartAntiBloatCompression,
  outputFormat: initialPrefs.outputFormat,
  quality: initialPrefs.quality,
  maxDimension: initialPrefs.maxDimension,
  watermark: initialPrefs.watermark,

  setCompressionEnabled: (enabled) => {
    set({ isCompressionEnabled: enabled });
    savePrefs(get());
  },

  toggleCompressionEnabled: () => {
    get().setCompressionEnabled(!get().isCompressionEnabled);
  },

  setAutoApplyWithoutPreview: (autoApplyWithoutPreview) => {
    set({ autoApplyWithoutPreview });
    savePrefs(get());
  },

  setSmartAntiBloatCompression: (smartAntiBloatCompression) => {
    set({ smartAntiBloatCompression });
    savePrefs(get());
  },

  setOutputFormat: (outputFormat) => {
    set({ outputFormat });
    savePrefs(get());
  },

  setQuality: (quality) => {
    const clamped = Math.min(98, Math.max(60, Math.round(quality)));
    set({ quality: clamped });
    savePrefs(get());
  },

  setMaxDimension: (maxDimension) => {
    set({ maxDimension });
    savePrefs(get());
  },

  setWatermark: (patch) => {
    const nextWatermark = sanitizeWatermarkConfig({
      ...get().watermark,
      ...patch,
    });
    set({ watermark: nextWatermark });
    savePrefs(get());
  },

  toggleWatermarkEnabled: () => {
    const current = get().watermark;
    get().setWatermark({ enabled: !current.enabled });
  },

  resetWatermarkDefaults: () => {
    set({ watermark: { ...DEFAULT_WATERMARK_CONFIG } });
    savePrefs(get());
  },
}));
