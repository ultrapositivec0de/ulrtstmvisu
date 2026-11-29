import { create } from 'zustand';

export type ThemeId =
  | 'dark'
  | 'light'
  | 'neon'
  | 'warm-paper'
  | 'nordic-dusk'
  | 'deep-amoled'
  | 'forest-moss'
  | 'soft-cream'
  | 'twilight-indigo'
  | 'sandstone-matte'
  | 'ocean-slate'
  | 'cozy';

export type ThemeCategory = 'base' | 'comfort-dark' | 'comfort-light' | 'effect';

export interface ThemeRegistryItem {
  id: ThemeId;
  labelKey:
    | 'themeNameDark'
    | 'themeNameLight'
    | 'themeNameNeon'
    | 'themeNameWarmPaper'
    | 'themeNameNordicDusk'
    | 'themeNameDeepAmoled'
    | 'themeNameForestMoss'
    | 'themeNameSoftCream'
    | 'themeNameTwilightIndigo'
    | 'themeNameSandstoneMatte'
    | 'themeNameOceanSlate'
    | 'themeNameCozy';
  category: ThemeCategory;
  isLight: boolean;
  recommendedAccent: string;
  /** 4 swatch preview dots: [background, card, text, accent] */
  swatches: [string, string, string, string];
}

export const THEMES_REGISTRY: ThemeRegistryItem[] = [
  {
    id: 'dark',
    labelKey: 'themeNameDark',
    category: 'base',
    isLight: false,
    recommendedAccent: 'cyan',
    swatches: ['#020617', '#1e293b', '#f1f5f9', '#06b6d4'],
  },
  {
    id: 'light',
    labelKey: 'themeNameLight',
    category: 'base',
    isLight: true,
    recommendedAccent: 'cyan',
    swatches: ['#ffffff', '#f1f5f9', '#0f172a', '#06b6d4'],
  },
  {
    id: 'cozy',
    labelKey: 'themeNameCozy',
    category: 'base',
    isLight: false,
    recommendedAccent: 'amber',
    swatches: ['#18120f', '#261b16', '#fef3c7', '#f59e0b'],
  },
  {
    id: 'warm-paper',
    labelKey: 'themeNameWarmPaper',
    category: 'base',
    isLight: true,
    recommendedAccent: 'amber',
    swatches: ['#f4ecd8', '#e5d9bc', '#3b2f24', '#f59e0b'],
  },
  {
    id: 'soft-cream',
    labelKey: 'themeNameSoftCream',
    category: 'comfort-light',
    isLight: true,
    recommendedAccent: 'teal',
    swatches: ['#f7f5ef', '#e7e3d8', '#292524', '#14b8a6'],
  },
  {
    id: 'sandstone-matte',
    labelKey: 'themeNameSandstoneMatte',
    category: 'comfort-light',
    isLight: true,
    recommendedAccent: 'orange',
    swatches: ['#eae4d9', '#d7cfbf', '#2c2621', '#f97316'],
  },
  {
    id: 'nordic-dusk',
    labelKey: 'themeNameNordicDusk',
    category: 'comfort-dark',
    isLight: false,
    recommendedAccent: 'blue',
    swatches: ['#1c222b', '#28313e', '#d8dee9', '#3b82f6'],
  },
  {
    id: 'deep-amoled',
    labelKey: 'themeNameDeepAmoled',
    category: 'comfort-dark',
    isLight: false,
    recommendedAccent: 'cyan',
    swatches: ['#000000', '#09090d', '#d4d4dc', '#06b6d4'],
  },
  {
    id: 'forest-moss',
    labelKey: 'themeNameForestMoss',
    category: 'comfort-dark',
    isLight: false,
    recommendedAccent: 'emerald',
    swatches: ['#101914', '#1a2821', '#d7e2da', '#10b981'],
  },
  {
    id: 'twilight-indigo',
    labelKey: 'themeNameTwilightIndigo',
    category: 'comfort-dark',
    isLight: false,
    recommendedAccent: 'amber',
    swatches: ['#131426', '#1a1c33', '#e4e6f2', '#f59e0b'],
  },
  {
    id: 'ocean-slate',
    labelKey: 'themeNameOceanSlate',
    category: 'comfort-dark',
    isLight: false,
    recommendedAccent: 'cyan',
    swatches: ['#0d1922', '#152937', '#dce8ef', '#06b6d4'],
  },
  {
    id: 'neon',
    labelKey: 'themeNameNeon',
    category: 'effect',
    isLight: false,
    recommendedAccent: 'cyan-cyber',
    swatches: ['#020210', '#080820', '#f0f0ff', '#00ffff'],
  },
];

const VALID_THEME_IDS = new Set<ThemeId>(THEMES_REGISTRY.map((t) => t.id));

export function getThemeDefinition(themeId: string): ThemeRegistryItem {
  return THEMES_REGISTRY.find((t) => t.id === themeId) || THEMES_REGISTRY[0];
}

function resolveInitialThemeId(): ThemeId {
  try {
    const savedId = localStorage.getItem('steem_theme_id') as ThemeId | null;
    if (savedId && VALID_THEME_IDS.has(savedId)) {
      return savedId;
    }
    const legacyVisual = localStorage.getItem('steem_visual_style');
    if (legacyVisual === 'neon') return 'neon';
    const legacyDark = localStorage.getItem('steem_dark_mode');
    if (legacyDark === 'false') return 'light';
  } catch {
    // ignore storage access issues
  }
  return 'dark';
}

interface ThemeStoreState {
  themeId: ThemeId;
  lastNonNeonThemeId: Exclude<ThemeId, 'neon'>;
  setThemeId: (id: ThemeId) => void;
}

const initialThemeId = resolveInitialThemeId();

export const useThemeStore = create<ThemeStoreState>((set) => ({
  themeId: initialThemeId,
  lastNonNeonThemeId: initialThemeId === 'neon' ? 'dark' : initialThemeId,
  setThemeId: (id) => {
    const safeId: ThemeId = VALID_THEME_IDS.has(id) ? id : 'dark';
    const def = getThemeDefinition(safeId);
    try {
      localStorage.setItem('steem_theme_id', safeId);
      localStorage.setItem('steem_dark_mode', String(!def.isLight));
      localStorage.setItem('steem_visual_style', safeId === 'neon' ? 'neon' : 'standard');
    } catch {
      // ignore storage access issues
    }
    set((state) => ({
      themeId: safeId,
      lastNonNeonThemeId: safeId === 'neon' ? state.lastNonNeonThemeId : safeId,
    }));
  },
}));
