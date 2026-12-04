import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  THEMES_REGISTRY,
  getThemeDefinition,
  useThemeStore,
  type ThemeId,
} from '../store/themeStore';
import { useAccessibilityStore } from '../store/accessibilityStore';

export interface ThemeOption {
  name: string;
  rgb: string;
  hex: string;
}

export interface FontOption {
  id: string;
  label: string;
  family: string;
  group?: 'accessibility' | 'sans' | 'serif' | 'mono';
}

export const THEME_ASSORTMENT: ThemeOption[] = [
  { name: 'cyan', rgb: '6 182 212', hex: '#06b6d4' },
  { name: 'blue', rgb: '59 130 246', hex: '#3b82f6' },
  { name: 'indigo', rgb: '99 102 241', hex: '#6366f1' },
  { name: 'violet', rgb: '139 92 246', hex: '#8b5cf6' },
  { name: 'purple', rgb: '168 85 247', hex: '#a855f7' },
  { name: 'pink', rgb: '236 72 153', hex: '#ec4899' },
  { name: 'rose', rgb: '244 63 94', hex: '#f43f5e' },
  { name: 'red', rgb: '239 68 68', hex: '#ef4444' },
  { name: 'orange', rgb: '249 115 22', hex: '#f97316' },
  { name: 'amber', rgb: '245 158 11', hex: '#f59e0b' },
  { name: 'yellow', rgb: '234 179 8', hex: '#eab308' },
  { name: 'lime', rgb: '132 204 22', hex: '#84cc16' },
  { name: 'emerald', rgb: '16 185 129', hex: '#10b981' },
  { name: 'teal', rgb: '20 184 166', hex: '#14b8a6' },
];

export const NEON_ASSORTMENT: ThemeOption[] = [
  { name: 'cyan-cyber', rgb: '0 255 255', hex: '#00ffff' },
  { name: 'magenta-cyber', rgb: '255 0 255', hex: '#ff00ff' },
  { name: 'electric-blue', rgb: '112 0 255', hex: '#7000ff' },
  { name: 'neon-green', rgb: '57 255 20', hex: '#39ff14' },
  { name: 'neon-yellow', rgb: '255 255 0', hex: '#ffff00' },
  { name: 'neon-orange', rgb: '255 110 0', hex: '#ff6e00' },
  { name: 'neon-red', rgb: '255 49 49', hex: '#ff3131' },
  { name: 'hot-pink', rgb: '255 105 180', hex: '#ff69b4' },
];

export const FONT_OPTIONS: FontOption[] = [
  // Accessibility / Easy Reading (UA Cyrillic + Latin)
  {
    id: 'inclusion-ukr',
    label: 'Inclusion UKR',
    group: 'accessibility',
    family: '"Inclusion UKR", "e-Ukraine", "Inter", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'e-ukraine',
    label: 'e-Ukraine',
    group: 'accessibility',
    family: '"e-Ukraine", "Inclusion UKR", "Inter", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'atkinson',
    label: 'Atkinson Hyperlegible',
    group: 'accessibility',
    family: '"Atkinson Hyperlegible Next", "e-Ukraine", "Inter", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'lexend',
    label: 'Lexend',
    group: 'accessibility',
    family: '"Lexend", "e-Ukraine", "Inter", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: 'opendyslexic',
    label: 'OpenDyslexic',
    group: 'accessibility',
    family: '"OpenDyslexic", "Inclusion UKR", "e-Ukraine", ui-sans-serif, sans-serif',
  },
  // Standard Fonts
  { id: 'sans', label: 'Inter Sans', group: 'sans', family: '"Inter", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
  { id: 'roboto', label: 'Roboto', group: 'sans', family: '"Roboto", "Segoe UI", ui-sans-serif, system-ui, sans-serif' },
  { id: 'open-sans', label: 'Open Sans', group: 'sans', family: '"Open Sans", "Segoe UI", ui-sans-serif, sans-serif' },
  { id: 'montserrat', label: 'Montserrat', group: 'sans', family: '"Montserrat", ui-sans-serif, system-ui, sans-serif' },
  { id: 'poppins', label: 'Poppins', group: 'sans', family: '"Poppins", ui-sans-serif, system-ui, sans-serif' },
  { id: 'lato', label: 'Lato', group: 'sans', family: '"Lato", ui-sans-serif, system-ui, sans-serif' },
  { id: 'rubik', label: 'Rubik', group: 'sans', family: '"Rubik", ui-sans-serif, system-ui, sans-serif' },
  { id: 'ubuntu', label: 'Ubuntu', group: 'sans', family: '"Ubuntu", "Segoe UI", ui-sans-serif, sans-serif' },
  { id: 'kanit', label: 'Kanit', group: 'sans', family: '"Kanit", ui-sans-serif, system-ui, sans-serif' },
  { id: 'work-sans', label: 'Work Sans', group: 'sans', family: '"Work Sans", ui-sans-serif, system-ui, sans-serif' },
  { id: 'serif', label: 'Merriweather', group: 'serif', family: '"Merriweather", Georgia, Cambria, "Times New Roman", Times, serif' },
  { id: 'lora', label: 'Lora', group: 'serif', family: '"Lora", Georgia, Cambria, "Times New Roman", Times, serif' },
  { id: 'playfair', label: 'Playfair', group: 'serif', family: '"Playfair Display", Georgia, "Times New Roman", serif' },
  { id: 'mono', label: 'JetBrains Mono', group: 'mono', family: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' },
  { id: 'fira', label: 'Fira Code', group: 'mono', family: '"Fira Code", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' },
  { id: 'source-code', label: 'Source Code Pro', group: 'mono', family: '"Source Code Pro", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' },
  { id: 'outfit', label: 'Outfit', group: 'sans', family: '"Outfit", ui-sans-serif, system-ui, sans-serif' },
  { id: 'grotesk', label: 'Space Grotesk', group: 'sans', family: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif' },
  { id: 'comfortaa', label: 'Comfortaa', group: 'sans', family: '"Comfortaa", "Comic Sans MS", cursive, sans-serif' },
  { id: 'oswald', label: 'Oswald', group: 'sans', family: '"Oswald", "Arial Narrow", ui-sans-serif, sans-serif' },
  { id: 'raleway', label: 'Raleway', group: 'sans', family: '"Raleway", ui-sans-serif, system-ui, sans-serif' },
];

export type UiScalePreset = 'compact' | 'normal' | 'large' | 'touch' | 'custom';

export interface UiScaleConfig {
  headerIconSize: number;
  headerHeight: number;
  galleryIconSize: number;
  toolbarIconSize: number;
}

export const UI_SCALE_PRESETS: Record<Exclude<UiScalePreset, 'custom'>, UiScaleConfig> = {
  compact: { headerIconSize: 16, headerHeight: 50, galleryIconSize: 14, toolbarIconSize: 16 },
  normal: { headerIconSize: 18, headerHeight: 56, galleryIconSize: 16, toolbarIconSize: 20 },
  large: { headerIconSize: 20, headerHeight: 62, galleryIconSize: 18, toolbarIconSize: 24 },
  touch: { headerIconSize: 22, headerHeight: 68, galleryIconSize: 20, toolbarIconSize: 26 },
};

function resolvePresetFallback() {
  const isMobile =
    typeof window !== 'undefined' &&
    (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches);
  return isMobile ? 'touch' : 'normal';
}

export function useThemeAndStyles() {
  const themeId = useThemeStore((s) => s.themeId);
  const storeSetThemeId = useThemeStore((s) => s.setThemeId);
  const lastNonNeonThemeId = useThemeStore((s) => s.lastNonNeonThemeId);

  const lineHeight = useAccessibilityStore((s) => s.lineHeight);
  const letterSpacing = useAccessibilityStore((s) => s.letterSpacing);
  const wordSpacing = useAccessibilityStore((s) => s.wordSpacing);
  const columnMeasure = useAccessibilityStore((s) => s.columnMeasure);
  const softenPeakContrast = useAccessibilityStore((s) => s.softenPeakContrast);

  const activeThemeDef = useMemo(() => getThemeDefinition(themeId), [themeId]);
  const isDarkMode = !activeThemeDef.isLight;
  const visualStyle: 'standard' | 'neon' = themeId === 'neon' ? 'neon' : 'standard';

  const [neonTextColored, setNeonTextColored] = useState(
    () => localStorage.getItem('steem_neon_text_colored') !== 'false',
  );
  const [themeColor, setThemeColor] = useState<string>(
    () => localStorage.getItem('steem_theme_color') || 'cyan',
  );
  const [editorFont, setEditorFont] = useState<string>(
    () => localStorage.getItem('steem_editor_font') || 'sans',
  );
  const parseSafeInt = (raw: string | null, fallback: number): number => {
    if (!raw) return fallback;
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const [editorFontSize, setEditorFontSize] = useState<number>(() =>
    parseSafeInt(localStorage.getItem('steem_editor_font_size'), 16)
  );

  const [uiScalePreset, setUiScalePreset] = useState<UiScalePreset>(() => {
    const saved = localStorage.getItem('steem_ui_scale_preset') as UiScalePreset | null;
    if (saved && (saved in UI_SCALE_PRESETS || saved === 'custom')) return saved;
    return resolvePresetFallback();
  });

  const [headerIconSize, setHeaderIconSize] = useState<number>(() => {
    const preset =
      (localStorage.getItem('steem_ui_scale_preset') as UiScalePreset) || resolvePresetFallback();
    const fallback = preset in UI_SCALE_PRESETS
      ? UI_SCALE_PRESETS[preset as keyof typeof UI_SCALE_PRESETS].headerIconSize
      : 18;
    return parseSafeInt(localStorage.getItem('steem_ui_header_icon_size'), fallback);
  });

  const [headerHeightAuto, setHeaderHeightAuto] = useState<boolean>(() => {
    const saved = localStorage.getItem('steem_ui_header_height_auto');
    return saved !== null ? saved === 'true' : true;
  });

  const [headerHeight, setHeaderHeight] = useState<number>(() => {
    const preset =
      (localStorage.getItem('steem_ui_scale_preset') as UiScalePreset) || resolvePresetFallback();
    const fallback = preset in UI_SCALE_PRESETS
      ? UI_SCALE_PRESETS[preset as keyof typeof UI_SCALE_PRESETS].headerHeight
      : 56;
    return parseSafeInt(localStorage.getItem('steem_ui_header_height'), fallback);
  });

  const [galleryIconSize, setGalleryIconSize] = useState<number>(() => {
    const preset =
      (localStorage.getItem('steem_ui_scale_preset') as UiScalePreset) || resolvePresetFallback();
    const fallback = preset in UI_SCALE_PRESETS
      ? UI_SCALE_PRESETS[preset as keyof typeof UI_SCALE_PRESETS].galleryIconSize
      : 16;
    return parseSafeInt(localStorage.getItem('steem_ui_gallery_icon_size'), fallback);
  });

  const [toolbarIconSize, setToolbarIconSize] = useState<number>(() =>
    parseSafeInt(localStorage.getItem('steem_toolbar_icon_size'), 20)
  );

  const applyUiScalePreset = (preset: UiScalePreset) => {
    setUiScalePreset(preset);
    localStorage.setItem('steem_ui_scale_preset', preset);
    if (preset !== 'custom') {
      const config = UI_SCALE_PRESETS[preset];
      setHeaderIconSize(config.headerIconSize);
      setHeaderHeight(config.headerHeight);
      setGalleryIconSize(config.galleryIconSize);
      setToolbarIconSize(config.toolbarIconSize);
    }
  };

  const [wysiwygSpacing, setWysiwygSpacing] = useState<number>(() =>
    parseSafeInt(localStorage.getItem('steem_wysiwyg_spacing'), 6)
  );
  const [isSpacingMenuOpen, setIsSpacingMenuOpen] = useState(false);

  const setIsDarkMode = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const targetDark = typeof next === 'function' ? next(isDarkMode) : next;
      storeSetThemeId(targetDark ? 'dark' : 'light');
    },
    [isDarkMode, storeSetThemeId],
  );

  const setVisualStyle = useCallback(
    (next: 'standard' | 'neon' | ((prev: 'standard' | 'neon') => 'standard' | 'neon')) => {
      const targetStyle = typeof next === 'function' ? next(visualStyle) : next;
      if (targetStyle === 'neon') {
        storeSetThemeId('neon');
      } else {
        storeSetThemeId(lastNonNeonThemeId || 'dark');
      }
    },
    [visualStyle, lastNonNeonThemeId, storeSetThemeId],
  );

  const setThemeId = useCallback(
    (nextId: ThemeId, applyRecommendedAccent = false) => {
      storeSetThemeId(nextId);
      if (applyRecommendedAccent) {
        const def = getThemeDefinition(nextId);
        setThemeColor(def.recommendedAccent);
      }
    },
    [storeSetThemeId],
  );

  const themeAssortment = useMemo(() => THEME_ASSORTMENT, []);
  const neonAssortment = useMemo(() => NEON_ASSORTMENT, []);
  const fontOptions = useMemo(() => FONT_OPTIONS, []);

  const activeAssortment = useMemo(
    () => (visualStyle === 'neon' ? neonAssortment : themeAssortment),
    [visualStyle, neonAssortment, themeAssortment],
  );

  useEffect(() => {
    localStorage.setItem('steem_neon_text_colored', String(neonTextColored));
  }, [neonTextColored]);

  useEffect(() => {
    localStorage.setItem('steem_theme_color', themeColor);
  }, [themeColor]);

  useEffect(() => {
    localStorage.setItem('steem_editor_font', editorFont);
  }, [editorFont]);

  useEffect(() => {
    localStorage.setItem('steem_editor_font_size', String(editorFontSize));
  }, [editorFontSize]);

  useEffect(() => {
    localStorage.setItem('steem_ui_scale_preset', uiScalePreset);
  }, [uiScalePreset]);

  useEffect(() => {
    localStorage.setItem('steem_ui_header_icon_size', String(headerIconSize));
  }, [headerIconSize]);

  useEffect(() => {
    localStorage.setItem('steem_ui_header_height', String(headerHeight));
  }, [headerHeight]);

  useEffect(() => {
    localStorage.setItem('steem_ui_header_height_auto', String(headerHeightAuto));
  }, [headerHeightAuto]);

  useEffect(() => {
    localStorage.setItem('steem_ui_gallery_icon_size', String(galleryIconSize));
  }, [galleryIconSize]);

  useEffect(() => {
    localStorage.setItem('steem_toolbar_icon_size', String(toolbarIconSize));
  }, [toolbarIconSize]);

  useEffect(() => {
    localStorage.setItem('steem_wysiwyg_spacing', String(wysiwygSpacing));
  }, [wysiwygSpacing]);

  // Synchronize theme data attributes, accent colors, fonts, UI scale, and readability tokens
  useEffect(() => {
    const accent = activeAssortment.find((t) => t.name === themeColor) || activeAssortment[0];
    const root = document.documentElement;
    const body = document.body;

    if (!activeAssortment.some((t) => t.name === themeColor) && accent) {
      setThemeColor(accent.name);
    }

    root.setAttribute('data-theme', activeThemeDef.id);
    root.setAttribute('data-theme-tone', activeThemeDef.isLight ? 'light' : 'dark');
    root.setAttribute('data-soft-contrast', softenPeakContrast ? 'true' : 'false');

    const isLight = activeThemeDef.isLight;
    const isNeon = activeThemeDef.id === 'neon';

    root.classList.toggle('theme-light', isLight);
    root.classList.toggle('theme-neon', isNeon);
    root.classList.toggle('dark', !isLight);

    if (body) {
      body.classList.toggle('theme-light', isLight);
      body.classList.toggle('theme-neon', isNeon);
      body.classList.toggle('dark', !isLight);
    }

    root.style.setProperty('--accent-color', accent.rgb);
    root.style.setProperty('--accent-rgb', accent.rgb);
    root.style.setProperty('--accent-hex', accent.hex);
    root.style.setProperty('--accent', accent.hex);

    const accentRgbComma = accent.rgb.split(' ').join(', ');
    if (isNeon) {
      root.style.setProperty('--border-color', `rgba(${accentRgbComma}, 0.25)`);
      root.style.setProperty('--border-subtle', `rgba(${accentRgbComma}, 0.25)`);
      root.style.setProperty('--border-focus', `rgba(${accentRgbComma}, 0.8)`);
      root.style.setProperty('--scrollbar-thumb', `rgba(${accentRgbComma}, 0.35)`);
      root.style.setProperty('--scrollbar-thumb-hover', `rgba(${accentRgbComma}, 0.6)`);
      root.style.setProperty('--modal-border', `rgba(${accentRgbComma}, 0.4)`);
      root.style.setProperty('--modal-header-border', `rgba(${accentRgbComma}, 0.25)`);
    } else {
      root.style.removeProperty('--border-color');
      root.style.removeProperty('--border-subtle');
      root.style.removeProperty('--scrollbar-thumb');
      root.style.removeProperty('--scrollbar-thumb-hover');
      root.style.removeProperty('--modal-border');
      root.style.removeProperty('--modal-header-border');
      root.style.setProperty('--border-focus', accent.hex);
    }

    const font = fontOptions.find((f) => f.id === editorFont) || fontOptions[0];
    root.style.setProperty('--font-editor', font.family);
    root.style.setProperty('--editor-font-size', `${editorFontSize}px`);

    // Accessibility readability tokens
    root.style.setProperty('--read-line-height', String(lineHeight));
    root.style.setProperty('--read-letter-spacing', `${letterSpacing}em`);
    root.style.setProperty('--read-word-spacing', `${wordSpacing}em`);
    root.style.setProperty('--read-measure', `${columnMeasure}ch`);

    // UI Scale tokens
    const computedHeaderHeight = headerHeightAuto
      ? Math.max(48, headerIconSize + 36)
      : headerHeight;
    const computedHeaderBtnSize = Math.max(32, headerIconSize + 14);

    root.style.setProperty('--header-icon-size', `${headerIconSize}px`);
    root.style.setProperty('--header-btn-size', `${computedHeaderBtnSize}px`);
    root.style.setProperty('--header-height', `${computedHeaderHeight}px`);
    root.style.setProperty('--gallery-icon-size', `${galleryIconSize}px`);
    root.style.setProperty('--toolbar-icon-size', `${toolbarIconSize}px`);
    root.style.setProperty('--toolbar-btn-size', `${toolbarIconSize + 16}px`);
    root.style.setProperty('--toolbar-btn-font-size', `${Math.round(toolbarIconSize * 0.85)}px`);
    root.style.setProperty('--wysiwyg-spacing', `${wysiwygSpacing}px`);
  }, [
    activeThemeDef,
    softenPeakContrast,
    themeColor,
    activeAssortment,
    editorFont,
    fontOptions,
    editorFontSize,
    lineHeight,
    letterSpacing,
    wordSpacing,
    columnMeasure,
    toolbarIconSize,
    wysiwygSpacing,
    headerIconSize,
    headerHeight,
    headerHeightAuto,
    galleryIconSize,
  ]);

  return {
    themeId,
    setThemeId,
    themesRegistry: THEMES_REGISTRY,
    isDarkMode,
    setIsDarkMode,
    visualStyle,
    setVisualStyle,
    neonTextColored,
    setNeonTextColored,
    themeColor,
    setThemeColor,
    editorFont,
    setEditorFont,
    editorFontSize,
    setEditorFontSize,
    uiScalePreset,
    setUiScalePreset,
    applyUiScalePreset,
    headerIconSize,
    setHeaderIconSize,
    headerHeight,
    setHeaderHeight,
    headerHeightAuto,
    setHeaderHeightAuto,
    galleryIconSize,
    setGalleryIconSize,
    toolbarIconSize,
    setToolbarIconSize,
    wysiwygSpacing,
    setWysiwygSpacing,
    isSpacingMenuOpen,
    setIsSpacingMenuOpen,
    themeAssortment,
    neonAssortment,
    activeAssortment,
    fontOptions,
  };
}
