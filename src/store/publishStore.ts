import { create } from 'zustand';
import { getCurrentTranslation } from '../hooks/useTranslation';
import { useFeedbackStore } from './feedbackStore';

const STORAGE_KEY_QUICK_TAGS = 'steem_quick_tags_v1';
const STORAGE_KEY_READER_CONFIG = 'steem_reader_config_v1';
const DEFAULT_QUICK_TAGS = [
  'steem',
  'steemit',
  'blog',
  'ukraine',
  'steemexclusive',
  'writing',
  'life',
  'art',
];

function loadInitialQuickTags(): string[] {
  if (typeof localStorage === 'undefined') return DEFAULT_QUICK_TAGS;
  try {
    const saved = localStorage.getItem(STORAGE_KEY_QUICK_TAGS);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.debug(e);
  }
  return DEFAULT_QUICK_TAGS;
}

function loadInitialAutoInbox(): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const saved = localStorage.getItem(STORAGE_KEY_READER_CONFIG);
    if (saved) {
      return Boolean(JSON.parse(saved).autoShowInbox);
    }
  } catch (e) {
    void e;
  }
  return false;
}

export interface PublishStoreState {
  pubTitle: string;
  pubTags: string;
  quickTags: string[];
  autoInbox: boolean;

  setPubTitle: (titleOrFn: string | ((prev: string) => string)) => void;
  setPubTags: (tagsOrFn: string | ((prev: string) => string)) => void;
  setQuickTags: (tagsOrFn: string[] | ((prev: string[]) => string[])) => void;
  pinTag: (tag: string) => void;
  setAutoInbox: (enabled: boolean) => void;
  handleSetAutoInbox: (enabled: boolean) => void;
  resetPublishDraftMeta: () => void;
}

export const usePublishStore = create<PublishStoreState>((set) => ({
  pubTitle: '',
  pubTags: '',
  quickTags: loadInitialQuickTags(),
  autoInbox: loadInitialAutoInbox(),

  setPubTitle: (titleOrFn) =>
    set((state) => ({
      pubTitle: typeof titleOrFn === 'function' ? titleOrFn(state.pubTitle) : titleOrFn,
    })),

  setPubTags: (tagsOrFn) =>
    set((state) => ({
      pubTags: typeof tagsOrFn === 'function' ? tagsOrFn(state.pubTags) : tagsOrFn,
    })),

  setQuickTags: (tagsOrFn) =>
    set((state) => {
      const next = typeof tagsOrFn === 'function' ? tagsOrFn(state.quickTags) : tagsOrFn;
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_QUICK_TAGS, JSON.stringify(next));
        } catch (e) {
          console.debug(e);
        }
      }
      return { quickTags: next };
    }),

  pinTag: (tag) => {
    const cleanTag = tag.toLowerCase().replace(/[^a-z0-9-]/g, '').trim();
    if (!cleanTag) return;
    const notify = useFeedbackStore.getState().notify;
    set((state) => {
      if (state.quickTags.includes(cleanTag)) {
        notify(getCurrentTranslation('tagAlreadyPinnedNotify').replace('{tag}', cleanTag), 'error');
        return state;
      }
      const updated = [...state.quickTags, cleanTag];
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_QUICK_TAGS, JSON.stringify(updated));
        } catch (e) {
          console.debug(e);
        }
      }
      notify(getCurrentTranslation('tagPinnedSuccessNotify').replace('{tag}', cleanTag), 'success');
      return { quickTags: updated };
    });
  },

  setAutoInbox: (enabled) => set({ autoInbox: enabled }),

  handleSetAutoInbox: (enabled) => {
    set({ autoInbox: enabled });
    if (typeof localStorage !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_READER_CONFIG);
        const cfg = saved ? JSON.parse(saved) : {};
        cfg.autoShowInbox = enabled;
        localStorage.setItem(STORAGE_KEY_READER_CONFIG, JSON.stringify(cfg));
      } catch (e) {
        void e;
      }
    }
  },

  resetPublishDraftMeta: () => set({ pubTitle: '', pubTags: '' }),
}));
