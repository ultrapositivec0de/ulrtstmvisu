import { create } from 'zustand';
import { ReaderConfig, SteemPost } from '../types';
import { useReaderProfileStore } from './readerProfileStore';
import {
  STORAGE_KEY_PINNED_POSTS,
  loadInitialPinnedPostsIndex,
  loadPinnedPostsFullFromDb,
  persistPinnedPosts,
  clearPersistedPinnedPosts,
} from '../services/reader/pinnedPostsStorage';

export { STORAGE_KEY_PINNED_POSTS };

export const STORAGE_KEY_READER_CONFIG = 'steem_reader_config_v1';
export const STORAGE_KEY_RESPONDED = 'steem_responded_v1';
export const STORAGE_KEY_READER_VIEW_MODE = 'steem_reader_view_mode_v1';
export const STORAGE_KEY_HIDDEN_REPLIES = 'steem_hidden_replies';

export const DEFAULT_READER_CONFIG: ReaderConfig = {
  whiteList: [],
  blackList: [],
  fontSize: 16,
  fontWeight: 400,
  limitPerUser: 5,
  daysLimit: 7,
  tags: [],
  contentWidth: 800,
  excludeMuted: true,
  autoLoadComments: false,
  strictTagMode: false,
  favoriteTags: ['ukraine', 'steem', 'hive-145157'],
  autoShowInbox: false,
  loadImages: true,
  enableVoteLogging: true,
  onlyWhitelist: false,
  loadFeedWithoutTag: false,
  rpcTimeoutSec: 30,
  rpcBatchSize: 25,
  curationLanguages: [],
  curationCommunityTag: '',
  priorityAuthors: [],
  onlyPriorityAuthors: false,
  autoLoadProfileOnTab: true,
};

export function loadInitialReaderConfig(): ReaderConfig {
  if (typeof localStorage === 'undefined') return DEFAULT_READER_CONFIG;
  const saved = localStorage.getItem(STORAGE_KEY_READER_CONFIG);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      let cleanedTags = parsed.tags;
      if (Array.isArray(cleanedTags) && cleanedTags.join(' ') === 'ukraine steemexclusive hive-105151') {
        cleanedTags = [];
      }
      let cleanedFavs = parsed.favoriteTags;
      if (!cleanedFavs || cleanedFavs.length === 0 || cleanedFavs.includes('hive-171319')) {
        cleanedFavs = DEFAULT_READER_CONFIG.favoriteTags;
      }
      return {
        ...DEFAULT_READER_CONFIG,
        ...parsed,
        autoShowInbox: parsed.autoShowInbox !== undefined ? Boolean(parsed.autoShowInbox) : false,
        strictTagMode: typeof parsed.strictTagMode === 'boolean' ? parsed.strictTagMode : false,
        limitPerUser: Number.isFinite(Number(parsed.limitPerUser)) ? Number(parsed.limitPerUser) : DEFAULT_READER_CONFIG.limitPerUser,
        daysLimit: Number.isFinite(Number(parsed.daysLimit)) ? Number(parsed.daysLimit) : DEFAULT_READER_CONFIG.daysLimit,
        contentWidth: Number.isFinite(Number(parsed.contentWidth)) ? Number(parsed.contentWidth) : DEFAULT_READER_CONFIG.contentWidth,
        tags: cleanedTags || [],
        favoriteTags: cleanedFavs,
        curationLanguages: Array.isArray(parsed.curationLanguages) ? parsed.curationLanguages : [],
        curationCommunityTag: typeof parsed.curationCommunityTag === 'string' ? parsed.curationCommunityTag : '',
        priorityAuthors: Array.isArray(parsed.priorityAuthors) ? parsed.priorityAuthors : [],
        onlyPriorityAuthors: Boolean(parsed.onlyPriorityAuthors),
        autoLoadProfileOnTab: parsed.autoLoadProfileOnTab !== undefined ? Boolean(parsed.autoLoadProfileOnTab) : true,
      };
    } catch {
      return DEFAULT_READER_CONFIG;
    }
  }
  return DEFAULT_READER_CONFIG;
}

export function loadInitialRespondedReplies(): Record<string, string> {
  if (typeof localStorage === 'undefined') return {};
  const saved = localStorage.getItem(STORAGE_KEY_RESPONDED);
  try {
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
}

export function loadInitialHiddenReplies(): Set<string> {
  if (typeof localStorage === 'undefined') return new Set();
  const saved = localStorage.getItem(STORAGE_KEY_HIDDEN_REPLIES);
  try {
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? new Set(parsed.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function safeSetItem(key: string, value: string) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.debug(e);
  }
}

function persistHiddenRepliesSet(setVal: Set<string>) {
  safeSetItem(STORAGE_KEY_HIDDEN_REPLIES, JSON.stringify(Array.from(setVal).slice(-300)));
}

function loadInitialViewMode(): 'feed' | 'curation' | 'profile' | 'settings' {
  if (typeof localStorage === 'undefined') return 'feed';
  const saved = localStorage.getItem(STORAGE_KEY_READER_VIEW_MODE);
  if (saved === 'feed' || saved === 'curation' || saved === 'profile' || saved === 'settings') {
    return saved;
  }
  return 'feed';
}

function normalizeVoter(voter: string | null | undefined): string {
  return (voter || '').trim().replace(/^@+/, '').toLowerCase();
}

function applyOptimisticVoteToListEntry(
  activeVotes: any[] | undefined,
  voter: string,
  weight: number,
): any[] | null {
  const cleanVoter = normalizeVoter(voter);
  if (!cleanVoter) return null;
  const existing = Array.isArray(activeVotes) ? activeVotes : [];

  if (weight === 0) {
    const filtered = existing.filter((v) => normalizeVoter(v?.voter) !== cleanVoter);
    return filtered.length !== existing.length ? filtered : null;
  }

  const existingIdx = existing.findIndex((v) => normalizeVoter(v?.voter) === cleanVoter);
  if (existingIdx !== -1) {
    const prevVote = existing[existingIdx] || {};
    if (prevVote.weight === weight && prevVote.percent === weight) {
      return null;
    }
    const updated = [...existing];
    updated[existingIdx] = { ...prevVote, weight, percent: weight };
    return updated;
  }

  return [...existing, { voter: cleanVoter, weight, percent: weight }];
}

export type ReaderFeedMode = 'trending' | 'created' | 'hot' | 'feed' | 'blog';
export type ReaderViewTab = 'feed' | 'curation' | 'profile' | 'settings';

export interface ReaderStoreState {
  // Config & Preferences
  config: ReaderConfig;
  updateConfig: (patch: Partial<ReaderConfig> | ((prev: ReaderConfig) => Partial<ReaderConfig>)) => void;
  setConfig: (configOrFn: ReaderConfig | ((prev: ReaderConfig) => ReaderConfig)) => void;

  // Feed & Selection
  selectedPost: SteemPost | null;
  setSelectedPost: (post: SteemPost | null) => void;
  activeTag: string;
  setActiveTag: (tag: string) => void;
  feedMode: ReaderFeedMode;
  setFeedMode: (mode: ReaderFeedMode) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchTag: string;
  setSearchTag: (tag: string) => void;
  isDetailView: boolean;
  setIsDetailView: (isDetail: boolean) => void;
  showInbox: boolean;
  setShowInbox: (show: boolean | ((prev: boolean) => boolean)) => void;
  expandedPosts: Set<string>;
  setExpandedPosts: (postsOrFn: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  postComments: Record<string, SteemPost[]>;
  setPostComments: (
    commentsOrFn:
      | Record<string, SteemPost[]>
      | ((prev: Record<string, SteemPost[]>) => Record<string, SteemPost[]>),
  ) => void;
  loadingComments: Set<string>;
  setLoadingComments: (loadingOrFn: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  commentingPost: SteemPost | null;
  setCommentingPost: (post: SteemPost | null) => void;
  commentBody: string;
  setCommentBody: (bodyOrFn: string | ((prev: string) => string)) => void;

  // View Navigation & Panels
  viewMode: ReaderViewTab;
  setViewMode: (mode: ReaderViewTab) => void;
  profileTargetUser: string | null;
  setProfileTargetUser: (username: string | null) => void;
  openProfile: (username?: string | null) => void;
  isReaderHeaderOpen: boolean;
  setIsReaderHeaderOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  showQuickPanel: boolean;
  setShowQuickPanel: (show: boolean | ((prev: boolean) => boolean)) => void;

  // Reading Options & Interaction
  voteWeight: number;
  setVoteWeight: (weight: number) => void;
  revealedImages: Set<string>;
  setRevealedImages: (images: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  revealImage: (permlink: string) => void;
  toggleRevealImage: (permlink: string) => void;
  resetReaderState: () => void;

  // Replies & History
  respondedReplies: Record<string, string>;
  setRespondedReplies: (
    replies: Record<string, string> | ((prev: Record<string, string>) => Record<string, string>),
  ) => void;
  recordRespondedReply: (permlink: string, body: string) => void;
  hiddenReplies: Set<string>;
  setHiddenReplies: (repliesOrFn: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  markRepliesHidden: (permlinks: string[]) => void;
  clearHiddenReplies: () => void;

  // Pinned / Kept-in-cache posts
  pinnedPosts: SteemPost[];
  hydratePinnedPostsFromDb: () => Promise<void>;
  togglePinPost: (post: SteemPost) => void;
  clearPinnedPosts: () => void;

  // Muted Manager
  showMutedManager: boolean;
  setShowMutedManager: (show: boolean | ((prev: boolean) => boolean)) => void;
  loadingMutedManager: boolean;
  setLoadingMutedManager: (loading: boolean | ((prev: boolean) => boolean)) => void;
  fetchedMutedUsers: string[];
  setFetchedMutedUsers: (users: string[] | ((prev: string[]) => string[])) => void;

  // Optimistic Mutations
  applyOptimisticVoteToPosts: (
    posts: SteemPost[],
    author: string,
    permlink: string,
    weight: number,
    voter?: string | null,
  ) => SteemPost[];

  applyOptimisticVoteToComments: (
    commentsMap: Record<string, SteemPost[]>,
    author: string,
    permlink: string,
    weight: number,
    voter?: string | null,
  ) => Record<string, SteemPost[]>;
}

export const useReaderStore = create<ReaderStoreState>((set) => {
  const initialConfig = loadInitialReaderConfig();
  return {
    config: initialConfig,
    selectedPost: null,
    setSelectedPost: (selectedPost) => set({ selectedPost, isDetailView: !!selectedPost }),
    activeTag: '',
    setActiveTag: (activeTag) => set({ activeTag }),
    feedMode: 'created',
    setFeedMode: (feedMode) => set({ feedMode }),
    searchQuery: '',
    setSearchQuery: (searchQuery) => set({ searchQuery }),
    searchTag: (initialConfig.tags || []).join(' '),
    setSearchTag: (searchTag) => set({ searchTag }),
    isDetailView: false,
    setIsDetailView: (isDetailView) => set({ isDetailView }),
    showInbox: false,
    setShowInbox: (showOrFn) => set((state) => ({ showInbox: typeof showOrFn === 'function' ? showOrFn(state.showInbox) : showOrFn })),
    expandedPosts: new Set<string>(),
    setExpandedPosts: (postsOrFn) =>
      set((state) => ({
        expandedPosts: typeof postsOrFn === 'function' ? postsOrFn(state.expandedPosts) : postsOrFn,
      })),
    postComments: {},
    setPostComments: (commentsOrFn) =>
      set((state) => ({
        postComments: typeof commentsOrFn === 'function' ? commentsOrFn(state.postComments) : commentsOrFn,
      })),
    loadingComments: new Set<string>(),
    setLoadingComments: (loadingOrFn) =>
      set((state) => ({
        loadingComments: typeof loadingOrFn === 'function' ? loadingOrFn(state.loadingComments) : loadingOrFn,
      })),
    commentingPost: null,
    setCommentingPost: (commentingPost) => set({ commentingPost }),
    commentBody: '',
    setCommentBody: (bodyOrFn) =>
      set((state) => ({
        commentBody: typeof bodyOrFn === 'function' ? bodyOrFn(state.commentBody) : bodyOrFn,
      })),
    updateConfig: (patch) => {
      set((state) => {
        const resolvedPatch = typeof patch === 'function' ? patch(state.config) : patch;
        const nextConfig = { ...state.config, ...resolvedPatch };
        safeSetItem(STORAGE_KEY_READER_CONFIG, JSON.stringify(nextConfig));
        return { config: nextConfig };
      });
    },
    setConfig: (configOrFn) => {
      set((state) => {
        const nextConfig = typeof configOrFn === 'function' ? configOrFn(state.config) : configOrFn;
        safeSetItem(STORAGE_KEY_READER_CONFIG, JSON.stringify(nextConfig));
        return { config: nextConfig };
      });
    },

    viewMode: loadInitialViewMode(),
    setViewMode: (mode) => {
      safeSetItem(STORAGE_KEY_READER_VIEW_MODE, mode);
      set({
        viewMode: mode,
        isReaderHeaderOpen: mode !== 'curation',
      });
    },
    profileTargetUser: useReaderProfileStore.getState().targetUsername,
    setProfileTargetUser: (username) => {
      const clean = (username || '').trim().replace(/^@+/, '').toLowerCase() || null;
      useReaderProfileStore.getState().setTargetUsername(clean);
      set({ profileTargetUser: clean });
    },
    openProfile: (username) => {
      const clean = (username || '').trim().replace(/^@+/, '').toLowerCase();
      const resolved =
        clean ||
        useReaderStore.getState().profileTargetUser ||
        useReaderProfileStore.getState().targetUsername ||
        null;
      useReaderProfileStore.getState().setTargetUsername(resolved);
      safeSetItem(STORAGE_KEY_READER_VIEW_MODE, 'profile');
      set({
        profileTargetUser: resolved,
        viewMode: 'profile',
        isReaderHeaderOpen: true,
      });
    },

    isReaderHeaderOpen: loadInitialViewMode() !== 'curation',
    setIsReaderHeaderOpen: (openOrFn) => {
      set((state) => ({
        isReaderHeaderOpen: typeof openOrFn === 'function' ? openOrFn(state.isReaderHeaderOpen) : openOrFn,
      }));
    },

    showQuickPanel: false,
    setShowQuickPanel: (showOrFn) => {
      set((state) => ({
        showQuickPanel: typeof showOrFn === 'function' ? showOrFn(state.showQuickPanel) : showOrFn,
      }));
    },

    voteWeight: 10000,
    setVoteWeight: (voteWeight) => set({ voteWeight }),

    revealedImages: new Set<string>(),
    setRevealedImages: (imagesOrFn) => {
      set((state) => ({
        revealedImages: typeof imagesOrFn === 'function' ? imagesOrFn(state.revealedImages) : imagesOrFn,
      }));
    },
    revealImage: (permlink) => {
      set((state) => {
        const next = new Set(state.revealedImages);
        next.add(permlink);
        return { revealedImages: next };
      });
    },
    toggleRevealImage: (permlink) => {
      set((state) => {
        const next = new Set(state.revealedImages);
        if (next.has(permlink)) {
          next.delete(permlink);
        } else {
          next.add(permlink);
        }
        return { revealedImages: next };
      });
    },
    resetReaderState: () => {
      set({
        selectedPost: null,
        activeTag: '',
        feedMode: 'created',
        searchQuery: '',
        searchTag: '',
        isDetailView: false,
        viewMode: 'feed',
        showInbox: false,
        showQuickPanel: false,
      });
    },

    respondedReplies: loadInitialRespondedReplies(),
    setRespondedReplies: (repliesOrFn) => {
      set((state) => {
        const next = typeof repliesOrFn === 'function' ? repliesOrFn(state.respondedReplies) : repliesOrFn;
        safeSetItem(STORAGE_KEY_RESPONDED, JSON.stringify(next));
        return { respondedReplies: next };
      });
    },
    recordRespondedReply: (permlink, body) => {
      set((state) => {
        const next = { ...state.respondedReplies, [permlink]: body };
        safeSetItem(STORAGE_KEY_RESPONDED, JSON.stringify(next));
        return { respondedReplies: next };
      });
    },

    hiddenReplies: loadInitialHiddenReplies(),
    setHiddenReplies: (repliesOrFn) => {
      set((state) => {
        const next = typeof repliesOrFn === 'function' ? repliesOrFn(state.hiddenReplies) : repliesOrFn;
        persistHiddenRepliesSet(next);
        return { hiddenReplies: next };
      });
    },
    markRepliesHidden: (permlinks) => {
      if (permlinks.length === 0) return;
      set((state) => {
        const next = new Set(state.hiddenReplies);
        for (const p of permlinks) {
          if (p) next.add(p);
        }
        persistHiddenRepliesSet(next);
        return { hiddenReplies: next };
      });
    },
    clearHiddenReplies: () => {
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.removeItem(STORAGE_KEY_HIDDEN_REPLIES);
        } catch (e) {
          console.debug(e);
        }
      }
      set({ hiddenReplies: new Set() });
    },

    pinnedPosts: loadInitialPinnedPostsIndex(),
    hydratePinnedPostsFromDb: async () => {
      const fullFromDb = await loadPinnedPostsFullFromDb();
      if (!fullFromDb || fullFromDb.length === 0) return;
      const fullMap = new Map(fullFromDb.map((p) => [`${p.author}/${p.permlink}`, p]));
      set((state) => {
        if (state.pinnedPosts.length === 0) {
          return { pinnedPosts: fullFromDb };
        }
        const merged = state.pinnedPosts.map((p) => fullMap.get(`${p.author}/${p.permlink}`) || p);
        return { pinnedPosts: merged };
      });
    },
    togglePinPost: (post) => {
      set((state) => {
        const key = `${post.author}/${post.permlink}`;
        const exists = state.pinnedPosts.some((p) => `${p.author}/${p.permlink}` === key);
        const next = exists
          ? state.pinnedPosts.filter((p) => `${p.author}/${p.permlink}` !== key)
          : [post, ...state.pinnedPosts].slice(0, 50);
        persistPinnedPosts(next);
        return { pinnedPosts: next };
      });
    },
    clearPinnedPosts: () => {
      clearPersistedPinnedPosts();
      set({ pinnedPosts: [] });
    },

    showMutedManager: false,
    setShowMutedManager: (showOrFn) => {
      set((state) => ({
        showMutedManager: typeof showOrFn === 'function' ? showOrFn(state.showMutedManager) : showOrFn,
      }));
    },
    loadingMutedManager: false,
    setLoadingMutedManager: (loadingOrFn) => {
      set((state) => ({
        loadingMutedManager: typeof loadingOrFn === 'function' ? loadingOrFn(state.loadingMutedManager) : loadingOrFn,
      }));
    },
    fetchedMutedUsers: [],
    setFetchedMutedUsers: (usersOrFn) => {
      set((state) => ({
        fetchedMutedUsers: typeof usersOrFn === 'function' ? usersOrFn(state.fetchedMutedUsers) : usersOrFn,
      }));
    },

    applyOptimisticVoteToPosts: (posts, author, permlink, weight, voter) => {
      if (!voter) return posts;
      return posts.map((p) => {
        if (p.author === author && p.permlink === permlink) {
          const nextVotes = applyOptimisticVoteToListEntry(p.active_votes, voter, weight);
          if (nextVotes) {
            return {
              ...p,
              active_votes: nextVotes,
            };
          }
        }
        return p;
      });
    },

    applyOptimisticVoteToComments: (commentsMap, author, permlink, weight, voter) => {
      if (!voter) return commentsMap;
      const next = { ...commentsMap };
      let hasChanged = false;
      Object.keys(next).forEach((key) => {
        next[key] = next[key].map((c) => {
          if (c.author === author && c.permlink === permlink) {
            const nextVotes = applyOptimisticVoteToListEntry(c.active_votes, voter, weight);
            if (nextVotes) {
              hasChanged = true;
              return {
                ...c,
                active_votes: nextVotes,
              };
            }
          }
          return c;
        });
      });
      return hasChanged ? next : commentsMap;
    },
  };
});
