import { create } from 'zustand';

export const STORAGE_KEY_FLOAT_CONFIG = 'steem_float_config';
export const STORAGE_KEY_FLOAT_UNDO_MIGRATION = 'steem_float_undo_hint_v1';
export const STORAGE_KEY_FLOAT_UNDO_CENTER_MIGRATION = 'steem_float_undo_center_v2';
export const DEFAULT_FLOAT_TOOLS = [
  'B',
  'I',
  'sub',
  'sup',
  'Undo',
  'Redo',
  'Img',
  'Gallery',
  'Caption',
  'Mentions',
  'Table',
  'Separator',
  'HR',
];

function insertHistoryToolsCentered(tools: string[], historyTools: readonly string[]): string[] {
  if (historyTools.length === 0) return tools;
  const imgIdx = tools.indexOf('Img');
  const insertAt =
    imgIdx > 0
      ? Math.min(imgIdx, Math.max(1, Math.floor(tools.length / 2)))
      : Math.floor(tools.length / 2);
  return [...tools.slice(0, insertAt), ...historyTools, ...tools.slice(insertAt)];
}

export type WidgetPosition = 'floating' | 'bottom' | 'hidden';

function loadInitialWidgetPos(): WidgetPosition {
  if (typeof localStorage === 'undefined') return 'bottom';
  const saved = localStorage.getItem('steem_widget_pos');
  if (saved === 'bottom' || saved === 'hidden' || saved === 'floating') return saved;
  return 'bottom';
}

function loadInitialWidgetOpacity(): number {
  if (typeof localStorage === 'undefined') return 1.0;
  const saved = localStorage.getItem('widget_opacity');
  if (saved === null) return 1.0;
  const num = Number(saved);
  return Number.isFinite(num) ? Math.min(1, Math.max(0.1, num)) : 1.0;
}

function loadInitialWidgetNoBorder(): boolean {
  if (typeof localStorage === 'undefined') return true;
  const saved = localStorage.getItem('widget_no_border');
  return saved === null ? true : saved === 'true';
}

export function loadInitialEnabledTools(): string[] {
  if (typeof localStorage === 'undefined') return [...DEFAULT_FLOAT_TOOLS];
  const saved = localStorage.getItem(STORAGE_KEY_FLOAT_CONFIG);
  const migrated = localStorage.getItem(STORAGE_KEY_FLOAT_UNDO_MIGRATION) === '1';
  const migratedCenter = localStorage.getItem(STORAGE_KEY_FLOAT_UNDO_CENTER_MIGRATION) === '1';

  const markMigrated = () => {
    try {
      localStorage.setItem(STORAGE_KEY_FLOAT_UNDO_MIGRATION, '1');
    } catch (e) {
      console.debug(e);
    }
  };

  const markCenterMigrated = () => {
    try {
      localStorage.setItem(STORAGE_KEY_FLOAT_UNDO_CENTER_MIGRATION, '1');
    } catch (e) {
      console.debug(e);
    }
  };

  if (!saved) {
    if (!migrated) markMigrated();
    if (!migratedCenter) markCenterMigrated();
    return [...DEFAULT_FLOAT_TOOLS];
  }

  try {
    const initial = JSON.parse(saved);
    const filtered = (
      Array.isArray(initial) ? Array.from(new Set(initial)) : [...DEFAULT_FLOAT_TOOLS]
    ).filter((tool): tool is string => typeof tool === 'string' && tool !== 'Grid');

    let result = filtered.length > 0 ? filtered : [...DEFAULT_FLOAT_TOOLS];
    let didChange = false;

    if (!migrated) {
      const missingHistoryTools = (['Undo', 'Redo'] as const).filter(
        (key) => !result.includes(key),
      );
      if (missingHistoryTools.length > 0) {
        result = insertHistoryToolsCentered(result, missingHistoryTools);
        didChange = true;
      }
      markMigrated();
      markCenterMigrated();
    } else if (!migratedCenter) {
      // Reposition Undo/Redo away from the far left edge once for users migrated by v1
      const startsWithHistory =
        (result[0] === 'Undo' && (result[1] === 'Redo' || !result.includes('Redo'))) ||
        (result[0] === 'Redo' && !result.includes('Undo'));
      if (startsWithHistory && result.length >= 4) {
        const leadingHistory = result.filter((key) => key === 'Undo' || key === 'Redo');
        const rest = result.filter((key) => key !== 'Undo' && key !== 'Redo');
        result = insertHistoryToolsCentered(rest, leadingHistory);
        didChange = true;
      }
      markCenterMigrated();
    }

    if (didChange) {
      persistEnabledTools(result);
    }

    return result;
  } catch {
    if (!migrated) markMigrated();
    if (!migratedCenter) markCenterMigrated();
    return [...DEFAULT_FLOAT_TOOLS];
  }
}

function persistEnabledTools(tools: string[]) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_FLOAT_CONFIG, JSON.stringify(tools));
  } catch (e) {
    console.debug(e);
  }
}

export interface UiOverlayStoreState {
  // Header & mobile dropdown menus
  showMobileToolsOpen: boolean;
  showLangMenu: boolean;
  showMobileTools1: boolean;
  showMobileTools2: boolean;

  // Floating formatting widget
  widgetPos: WidgetPosition;
  isWidgetVisible: boolean;
  floatingPos: { x: number; y: number } | null;
  widgetOpacity: number;
  widgetNoBorder: boolean;
  enabledTools: string[];
  menuDirection: 'up' | 'down';
  lockedToolsWidth: number | null;

  setShowMobileToolsOpen: (val: boolean | ((prev: boolean) => boolean)) => void;
  setShowLangMenu: (val: boolean | ((prev: boolean) => boolean)) => void;
  setShowMobileTools1: (val: boolean | ((prev: boolean) => boolean)) => void;
  setShowMobileTools2: (val: boolean | ((prev: boolean) => boolean)) => void;
  closeAllHeaderPopovers: () => void;

  setWidgetPos: (val: WidgetPosition | ((prev: WidgetPosition) => WidgetPosition)) => void;
  setIsWidgetVisible: (val: boolean | ((prev: boolean) => boolean)) => void;
  setFloatingPos: (
    val:
      | { x: number; y: number }
      | null
      | ((prev: { x: number; y: number } | null) => { x: number; y: number } | null),
  ) => void;
  setWidgetOpacity: (val: number | ((prev: number) => number)) => void;
  setWidgetNoBorder: (val: boolean | ((prev: boolean) => boolean)) => void;
  setEnabledTools: (val: string[] | ((prev: string[]) => string[])) => void;
  setMenuDirection: (val: 'up' | 'down' | ((prev: 'up' | 'down') => 'up' | 'down')) => void;
  setLockedToolsWidth: (val: number | null | ((prev: number | null) => number | null)) => void;
  toggleTool: (key: string) => void;
  moveTool: (key: string, dir: 'up' | 'down') => void;
}

export const useUiOverlayStore = create<UiOverlayStoreState>((set) => ({
  showMobileToolsOpen: false,
  showLangMenu: false,
  showMobileTools1: false,
  showMobileTools2: false,

  widgetPos: loadInitialWidgetPos(),
  isWidgetVisible: false,
  floatingPos: null,
  widgetOpacity: loadInitialWidgetOpacity(),
  widgetNoBorder: loadInitialWidgetNoBorder(),
  enabledTools: loadInitialEnabledTools(),
  menuDirection: 'up',
  lockedToolsWidth: null,

  setShowMobileToolsOpen: (val) =>
    set((s) => ({ showMobileToolsOpen: typeof val === 'function' ? val(s.showMobileToolsOpen) : val })),
  setShowLangMenu: (val) =>
    set((s) => ({ showLangMenu: typeof val === 'function' ? val(s.showLangMenu) : val })),
  setShowMobileTools1: (val) =>
    set((s) => ({ showMobileTools1: typeof val === 'function' ? val(s.showMobileTools1) : val })),
  setShowMobileTools2: (val) =>
    set((s) => ({ showMobileTools2: typeof val === 'function' ? val(s.showMobileTools2) : val })),
  closeAllHeaderPopovers: () =>
    set({
      showMobileTools1: false,
      showMobileTools2: false,
      showMobileToolsOpen: false,
      showLangMenu: false,
    }),

  setWidgetPos: (val) =>
    set((s) => {
      const next = typeof val === 'function' ? val(s.widgetPos) : val;
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem('steem_widget_pos', next);
        } catch (e) {
          console.debug(e);
        }
      }
      return { widgetPos: next };
    }),
  setIsWidgetVisible: (val) =>
    set((s) => ({ isWidgetVisible: typeof val === 'function' ? val(s.isWidgetVisible) : val })),
  setFloatingPos: (val) =>
    set((s) => ({ floatingPos: typeof val === 'function' ? val(s.floatingPos) : val })),
  setWidgetOpacity: (val) =>
    set((s) => ({ widgetOpacity: typeof val === 'function' ? val(s.widgetOpacity) : val })),
  setWidgetNoBorder: (val) =>
    set((s) => ({ widgetNoBorder: typeof val === 'function' ? val(s.widgetNoBorder) : val })),
  setEnabledTools: (val) =>
    set((s) => ({ enabledTools: typeof val === 'function' ? val(s.enabledTools) : val })),
  setMenuDirection: (val) =>
    set((s) => ({ menuDirection: typeof val === 'function' ? val(s.menuDirection) : val })),
  setLockedToolsWidth: (val) =>
    set((s) => ({ lockedToolsWidth: typeof val === 'function' ? val(s.lockedToolsWidth) : val })),

  toggleTool: (key) =>
    set((s) => {
      const next = s.enabledTools.includes(key)
        ? s.enabledTools.filter((t) => t !== key)
        : [...s.enabledTools, key];
      persistEnabledTools(next);
      return { enabledTools: next };
    }),

  moveTool: (key, dir) =>
    set((s) => {
      const idx = s.enabledTools.indexOf(key);
      if (idx === -1) return s;
      const next = [...s.enabledTools];
      const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= next.length) return s;
      [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
      persistEnabledTools(next);
      return { enabledTools: next };
    }),
}));
