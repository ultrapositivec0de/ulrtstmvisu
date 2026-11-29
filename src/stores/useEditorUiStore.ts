import { create } from 'zustand';

const LEGACY_ONDEMAND_SYNC_KEY = 'steem_on_demand_sync';
const ONDEMAND_SYNC_KEY = 'steem_ondemand_sync';
const STORAGE_KEY_USERS = 'steem_users_v2';

export interface TargetReaderPost {
  author: string;
  permlink: string;
  commentAuthor?: string;
  commentPermlink?: string;
}

const getInitialOnDemandSync = (): boolean => {
  if (typeof localStorage === 'undefined') return false;
  try {
    const current = localStorage.getItem(ONDEMAND_SYNC_KEY);
    if (current !== null) return current === 'true';
    const legacy = localStorage.getItem(LEGACY_ONDEMAND_SYNC_KEY);
    if (legacy !== null) {
      localStorage.setItem(ONDEMAND_SYNC_KEY, legacy);
      localStorage.removeItem(LEGACY_ONDEMAND_SYNC_KEY);
      return legacy === 'true';
    }
  } catch {
    return false;
  }
  return false;
};

const getInitialMentions = (): string[] => {
  if (typeof localStorage === 'undefined') return [];
  try {
    const saved = localStorage.getItem(STORAGE_KEY_USERS);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

export interface EditorUiStoreState {
  splitWords: number;
  activeMobileTab: 'editor' | 'preview';
  isEditorFocused: boolean;
  isMiniGalleryOpen: boolean;
  justInsertedUrl: string | null;
  isWidgetMenuOpen: boolean;
  onDemandSyncEnabled: boolean;
  mentions: string[];
  newMention: string;
  targetReaderPost: TargetReaderPost | null;

  setSplitWords: (action: number | ((prev: number) => number)) => void;
  setActiveMobileTab: (action: 'editor' | 'preview' | ((prev: 'editor' | 'preview') => 'editor' | 'preview')) => void;
  setIsEditorFocused: (action: boolean | ((prev: boolean) => boolean)) => void;
  setIsMiniGalleryOpen: (action: boolean | ((prev: boolean) => boolean)) => void;
  setJustInsertedUrl: (action: string | null | ((prev: string | null) => string | null)) => void;
  setIsWidgetMenuOpen: (action: boolean | ((prev: boolean) => boolean)) => void;
  setOnDemandSyncEnabled: (action: boolean | ((prev: boolean) => boolean)) => void;
  setMentions: (action: string[] | ((prev: string[]) => string[])) => void;
  setNewMention: (action: string | ((prev: string) => string)) => void;
  setTargetReaderPost: (action: TargetReaderPost | null | ((prev: TargetReaderPost | null) => TargetReaderPost | null)) => void;
}

export const useEditorUiStore = create<EditorUiStoreState>((set) => ({
  splitWords: 300,
  activeMobileTab: 'editor',
  isEditorFocused: false,
  isMiniGalleryOpen: false,
  justInsertedUrl: null,
  isWidgetMenuOpen: false,
  onDemandSyncEnabled: getInitialOnDemandSync(),
  mentions: getInitialMentions(),
  newMention: '',
  targetReaderPost: null,

  setSplitWords: (action) =>
    set((state) => ({
      splitWords: typeof action === 'function' ? action(state.splitWords) : action,
    })),

  setActiveMobileTab: (action) =>
    set((state) => ({
      activeMobileTab: typeof action === 'function' ? action(state.activeMobileTab) : action,
    })),

  setIsEditorFocused: (action) =>
    set((state) => ({
      isEditorFocused: typeof action === 'function' ? action(state.isEditorFocused) : action,
    })),

  setIsMiniGalleryOpen: (action) =>
    set((state) => ({
      isMiniGalleryOpen: typeof action === 'function' ? action(state.isMiniGalleryOpen) : action,
    })),

  setJustInsertedUrl: (action) =>
    set((state) => ({
      justInsertedUrl: typeof action === 'function' ? action(state.justInsertedUrl) : action,
    })),

  setIsWidgetMenuOpen: (action) =>
    set((state) => ({
      isWidgetMenuOpen: typeof action === 'function' ? action(state.isWidgetMenuOpen) : action,
    })),

  setOnDemandSyncEnabled: (action) =>
    set((state) => {
      const next = typeof action === 'function' ? action(state.onDemandSyncEnabled) : action;
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(ONDEMAND_SYNC_KEY, String(next));
        } catch {
          /* ignore storage quota error */
        }
      }
      return { onDemandSyncEnabled: next };
    }),

  setMentions: (action) =>
    set((state) => ({
      mentions: typeof action === 'function' ? action(state.mentions) : action,
    })),

  setNewMention: (action) =>
    set((state) => ({
      newMention: typeof action === 'function' ? action(state.newMention) : action,
    })),

  setTargetReaderPost: (action) =>
    set((state) => ({
      targetReaderPost: typeof action === 'function' ? action(state.targetReaderPost) : action,
    })),
}));
