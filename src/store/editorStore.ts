import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  resolveInitialLanguage,
  type LanguagePreferenceMode,
} from '../locales/languageDetection';
import { readAutosaveMarkdown } from '../services/editor/editorPersistence';

export interface EditorStats {
  words: number;
  chars: number;
}

export interface CursorPosition {
  row: number;
  col: number;
}

export interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  code: boolean;
  strikethrough: boolean;
  sub: boolean;
  sup: boolean;
  phishy: boolean;
}

export interface EditorState {
  lines: string[];
  cursor: CursorPosition | null;
  selectionStart: number | null;
  selectionEnd: number | null;
  setLines: (lines: string[]) => void;
  updateLine: (index: number, newText: string) => void;
  setCursor: (cursor: CursorPosition | null) => void;
  setSelection: (start: number | null, end: number | null) => void;

  content: string;
  setContent: (content: string) => void;
  stats: EditorStats;
  cleanStats: EditorStats;
  setStats: (stats: EditorStats, cleanStats: EditorStats) => void;

  wpm: number;
  setWpm: (wpm: number) => void;

  currentLang: string;
  setCurrentLang: (lang: string) => void;
  langMode: LanguagePreferenceMode;
  setLangMode: (mode: LanguagePreferenceMode) => void;

  // View & formatting preferences
  isLivePreviewEnabled: boolean;
  setIsLivePreviewEnabled: (enabled: boolean | ((prev: boolean) => boolean)) => void;
  toggleLivePreview: () => void;

  syncScrollEnabled: boolean;
  setSyncScrollEnabled: (enabled: boolean | ((prev: boolean) => boolean)) => void;

  beautifyEnabled: boolean;
  setBeautifyEnabled: (enabled: boolean | ((prev: boolean) => boolean)) => void;

  activeFormats: ActiveFormats;
  setActiveFormats: (formats: Partial<ActiveFormats> | ((prev: ActiveFormats) => ActiveFormats)) => void;

  // Live post editing metadata (synchronous mirror to prevent content-subscribe races)
  editingPermlink: string | null;
  setEditingPermlink: (permlink: string | null) => void;
  editingOriginalTitle: string | null;
  setEditingOriginalTitle: (title: string | null) => void;
}

const DEFAULT_ACTIVE_FORMATS: ActiveFormats = {
  bold: false,
  italic: false,
  code: false,
  strikethrough: false,
  sub: false,
  sup: false,
  phishy: false,
};

const getInitialLang = () => resolveInitialLanguage().lang;
const getInitialLangMode = (): LanguagePreferenceMode => resolveInitialLanguage().mode;

const getInitialLivePreview = () => {
  if (typeof localStorage === 'undefined') return false;
  return localStorage.getItem('steem_live_preview_enabled') === 'true';
};

const getInitialSyncScroll = () => {
  if (typeof localStorage === 'undefined') return true;
  return localStorage.getItem('steem_sync_scroll') !== 'false';
};

const getInitialBeautify = () => {
  if (typeof localStorage === 'undefined') return true;
  return localStorage.getItem('steem_beautify') !== 'false';
};

export const useEditorStore = create<EditorState>()(
  subscribeWithSelector((set) => {
    const initialContent = readAutosaveMarkdown();
    return {
      lines: initialContent.split('\n'),
      cursor: null,
      selectionStart: null,
      selectionEnd: null,
      content: initialContent,
      stats: { words: 0, chars: 0 },
      cleanStats: { words: 0, chars: 0 },
      setStats: (stats, cleanStats) => set({ stats, cleanStats }),
      setLines: (lines) => set({ lines, content: lines.join('\n') }),
      updateLine: (index, newText) =>
        set((state) => {
          const baseLines = state.lines.length > 0 ? state.lines : state.content.split('\n');
          const safeIndex = Math.max(0, Math.min(index, baseLines.length - 1));
          const newLines = [...baseLines];
          newLines[safeIndex] = newText;
          return { lines: newLines, content: newLines.join('\n') };
        }),
      setCursor: (cursor) => set({ cursor }),
      setSelection: (start, end) => set({ selectionStart: start, selectionEnd: end }),
      setContent: (content) => set({ content, lines: content.split('\n') }),
      wpm: 0,
      setWpm: (wpm) => set({ wpm }),
      currentLang: getInitialLang(),
      setCurrentLang: (currentLang) => set({ currentLang }),
      langMode: getInitialLangMode(),
      setLangMode: (langMode) => set({ langMode }),

      isLivePreviewEnabled: getInitialLivePreview(),
      setIsLivePreviewEnabled: (action) =>
        set((state) => {
          const next = typeof action === 'function' ? action(state.isLivePreviewEnabled) : action;
          if (typeof localStorage !== 'undefined') {
            try {
              localStorage.setItem('steem_live_preview_enabled', String(next));
            } catch (e) {
              console.debug(e);
            }
          }
          return { isLivePreviewEnabled: next };
        }),
      toggleLivePreview: () =>
        set((state) => {
          const next = !state.isLivePreviewEnabled;
          if (typeof localStorage !== 'undefined') {
            try {
              localStorage.setItem('steem_live_preview_enabled', String(next));
            } catch (e) {
              console.debug(e);
            }
          }
          return { isLivePreviewEnabled: next };
        }),

      syncScrollEnabled: getInitialSyncScroll(),
      setSyncScrollEnabled: (action) =>
        set((state) => {
          const next = typeof action === 'function' ? action(state.syncScrollEnabled) : action;
          if (typeof localStorage !== 'undefined') {
            try {
              localStorage.setItem('steem_sync_scroll', String(next));
            } catch (e) {
              console.debug(e);
            }
          }
          return { syncScrollEnabled: next };
        }),

      beautifyEnabled: getInitialBeautify(),
      setBeautifyEnabled: (action) =>
        set((state) => {
          const next = typeof action === 'function' ? action(state.beautifyEnabled) : action;
          if (typeof localStorage !== 'undefined') {
            try {
              localStorage.setItem('steem_beautify', String(next));
            } catch (e) {
              console.debug(e);
            }
          }
          return { beautifyEnabled: next };
        }),

      activeFormats: DEFAULT_ACTIVE_FORMATS,
      setActiveFormats: (formatsOrFn) =>
        set((state) => {
          const next =
            typeof formatsOrFn === 'function'
              ? formatsOrFn(state.activeFormats)
              : { ...state.activeFormats, ...formatsOrFn };
          if (next === state.activeFormats) return state;
          const keys = Object.keys(state.activeFormats) as Array<keyof ActiveFormats>;
          if (keys.every((k) => state.activeFormats[k] === next[k])) {
            return state;
          }
          return { activeFormats: next };
        }),

      editingPermlink: null,
      setEditingPermlink: (editingPermlink) => set({ editingPermlink }),
      editingOriginalTitle: null,
      setEditingOriginalTitle: (editingOriginalTitle) => set({ editingOriginalTitle }),
    };
  })
);

export function getRowColFromOffset(text: string, offset: number): CursorPosition {
  let row = 0;
  let lastNewline = -1;
  const len = Math.max(0, Math.min(offset, text.length));
  for (let i = 0; i < len; i++) {
    if (text[i] === '\n') {
      row++;
      lastNewline = i;
    }
  }
  return {
    row,
    col: len - (lastNewline + 1),
  };
}

export function getOffsetFromRowCol(text: string, cursor: CursorPosition): number {
  const lines = text.split('\n');
  if (lines.length === 0) return 0;
  const clampedRow = Math.max(0, Math.min(cursor.row, lines.length - 1));
  const clampedCol = Math.max(0, Math.min(cursor.col, lines[clampedRow].length));
  let offset = 0;
  for (let i = 0; i < clampedRow; i++) {
    offset += lines[i].length + 1;
  }
  return offset + clampedCol;
}
