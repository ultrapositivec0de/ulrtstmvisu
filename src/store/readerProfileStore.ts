import { create } from 'zustand';
import { SteemPost } from '../types';
import {
  SteemProfileData,
  SteemFollowEntry,
  cleanSteemUsername,
} from '../services/steem/profileService';
import {
  getAllProfileCacheEntries,
  saveProfileCacheEntry,
  deleteProfileCacheEntry,
  clearProfileCacheDb,
} from '../services/profileCacheDb';

export type ProfileTab = 'blog' | 'posts' | 'comments' | 'follows';
export type FollowSubTab = 'followers' | 'following';

export const STORAGE_KEY_PROFILE_TARGET = 'steem_profile_target_user_v1';
export const STORAGE_KEY_PROFILE_ACTIVE_TAB = 'steem_profile_active_tab_v1';
export const STORAGE_KEY_PROFILE_FOLLOW_SUBTAB = 'steem_profile_follow_subtab_v1';

export interface ProfileUserCacheEntry {
  profile: SteemProfileData | null;
  profileError: string | null;
  isFollowing: boolean;
  isMuted: boolean;
  blogPosts: SteemPost[];
  blogHasMore: boolean;
  authorPosts: SteemPost[];
  postsHasMore: boolean;
  comments: SteemPost[];
  commentsHasMore: boolean;
  followers: SteemFollowEntry[];
  followersHasMore: boolean;
  following: SteemFollowEntry[];
  followingHasMore: boolean;
  loadedTabs: Record<string, boolean>;
  lastFetchedAt: number;
}

export const EMPTY_PROFILE_CACHE_ENTRY: ProfileUserCacheEntry = {
  profile: null,
  profileError: null,
  isFollowing: false,
  isMuted: false,
  blogPosts: [],
  blogHasMore: false,
  authorPosts: [],
  postsHasMore: false,
  comments: [],
  commentsHasMore: false,
  followers: [],
  followersHasMore: false,
  following: [],
  followingHasMore: false,
  loadedTabs: {},
  lastFetchedAt: 0,
};

const MAX_CACHED_PROFILES = 12;

function readStorageStr(key: string): string | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorageStr(key: string, val: string | null): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (val) {
      localStorage.setItem(key, val);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

function loadInitialTargetUsername(): string | null {
  const raw = readStorageStr(STORAGE_KEY_PROFILE_TARGET);
  const clean = cleanSteemUsername(raw || '');
  return clean || null;
}

function loadInitialActiveTab(): ProfileTab {
  const raw = readStorageStr(STORAGE_KEY_PROFILE_ACTIVE_TAB);
  if (raw === 'blog' || raw === 'posts' || raw === 'comments' || raw === 'follows') {
    return raw;
  }
  return 'blog';
}

function loadInitialFollowSubTab(): FollowSubTab {
  const raw = readStorageStr(STORAGE_KEY_PROFILE_FOLLOW_SUBTAB);
  if (raw === 'followers' || raw === 'following') {
    return raw;
  }
  return 'followers';
}

function patchListByPostKey(
  posts: SteemPost[],
  author: string,
  permlink: string,
  updater: (post: SteemPost) => SteemPost,
): { list: SteemPost[]; changed: boolean } {
  let changed = false;
  const cleanAuthor = cleanSteemUsername(author);
  const next = posts.map((post) => {
    if (
      cleanSteemUsername(post.author) === cleanAuthor &&
      post.permlink === permlink
    ) {
      const updated = updater(post);
      if (updated !== post) {
        changed = true;
        return updated;
      }
    }
    return post;
  });
  return { list: changed ? next : posts, changed };
}

export interface ReaderProfileStoreState {
  targetUsername: string | null;
  activeTab: ProfileTab;
  followSubTab: FollowSubTab;
  cacheOrder: string[];
  cacheByUser: Record<string, ProfileUserCacheEntry>;
  isHydrated: boolean;
  hydrateFromDb: () => Promise<void>;
  setTargetUsername: (username: string | null) => void;
  setActiveTab: (tab: ProfileTab) => void;
  setFollowSubTab: (subTab: FollowSubTab) => void;
  setUserCache: (
    username: string,
    updater:
      | Partial<ProfileUserCacheEntry>
      | ((prev: ProfileUserCacheEntry) => ProfileUserCacheEntry),
  ) => void;
  resetUserCache: (username: string) => void;
  clearAllProfileCache: () => Promise<void>;
  applyOptimisticVote: (
    author: string,
    permlink: string,
    weight: number,
    voter?: string | null,
  ) => void;
  patchPost: (
    author: string,
    permlink: string,
    updater: (post: SteemPost) => SteemPost,
  ) => string[];
}

let activeHydrationPromise: Promise<void> | null = null;

export const useReaderProfileStore = create<ReaderProfileStoreState>((set, get) => ({
  targetUsername: loadInitialTargetUsername(),
  activeTab: loadInitialActiveTab(),
  followSubTab: loadInitialFollowSubTab(),
  cacheOrder: [],
  cacheByUser: {},
  isHydrated: false,

  hydrateFromDb: async () => {
    if (get().isHydrated) return;
    if (activeHydrationPromise) return activeHydrationPromise;

    activeHydrationPromise = (async () => {
      try {
        const stored = await getAllProfileCacheEntries();
        set((state) => {
          const mergedCache: Record<string, ProfileUserCacheEntry> = { ...state.cacheByUser };
          const orderedFromDb: string[] = [];

          for (const rec of stored) {
            const key = cleanSteemUsername(rec.username);
            if (!key || !rec.entry) continue;
            orderedFromDb.push(key);
            const existing = mergedCache[key];
            if (!existing || (existing.lastFetchedAt || 0) <= (rec.entry.lastFetchedAt || 0)) {
              mergedCache[key] = {
                ...EMPTY_PROFILE_CACHE_ENTRY,
                ...rec.entry,
              };
            }
          }

          const combinedOrder = Array.from(
            new Set([...state.cacheOrder, ...orderedFromDb]),
          ).slice(0, MAX_CACHED_PROFILES);

          return {
            cacheOrder: combinedOrder,
            cacheByUser: mergedCache,
            isHydrated: true,
          };
        });
      } catch {
        set({ isHydrated: true });
      } finally {
        activeHydrationPromise = null;
      }
    })();

    return activeHydrationPromise;
  },

  setTargetUsername: (username) => {
    const clean = cleanSteemUsername(username || '');
    const normalized = clean || null;
    writeStorageStr(STORAGE_KEY_PROFILE_TARGET, normalized);
    set({ targetUsername: normalized });
  },

  setActiveTab: (activeTab) => {
    writeStorageStr(STORAGE_KEY_PROFILE_ACTIVE_TAB, activeTab);
    set({ activeTab });
  },

  setFollowSubTab: (followSubTab) => {
    writeStorageStr(STORAGE_KEY_PROFILE_FOLLOW_SUBTAB, followSubTab);
    set({ followSubTab });
  },

  setUserCache: (username, updater) => {
    const key = cleanSteemUsername(username);
    if (!key) return;

    let updatedEntryToPersist: ProfileUserCacheEntry | null = null;
    const evictedKeys: string[] = [];

    set((state) => {
      const prevEntry = state.cacheByUser[key] || EMPTY_PROFILE_CACHE_ENTRY;
      const nextEntry =
        typeof updater === 'function'
          ? updater(prevEntry)
          : { ...prevEntry, ...updater };

      updatedEntryToPersist = nextEntry;

      const nextOrder = [key, ...state.cacheOrder.filter((u) => u !== key)];
      const nextCache: Record<string, ProfileUserCacheEntry> = {
        ...state.cacheByUser,
        [key]: nextEntry,
      };

      while (nextOrder.length > MAX_CACHED_PROFILES) {
        const evicted = nextOrder.pop();
        if (evicted && evicted !== key) {
          delete nextCache[evicted];
          evictedKeys.push(evicted);
        }
      }

      return {
        cacheOrder: nextOrder,
        cacheByUser: nextCache,
      };
    });

    if (updatedEntryToPersist) {
      void saveProfileCacheEntry(key, updatedEntryToPersist);
    }
    for (const evicted of evictedKeys) {
      void deleteProfileCacheEntry(evicted);
    }
  },

  resetUserCache: (username) => {
    const key = cleanSteemUsername(username);
    if (!key) return;
    set((state) => {
      if (!state.cacheByUser[key]) return state;
      const nextCache = { ...state.cacheByUser };
      delete nextCache[key];
      return {
        cacheOrder: state.cacheOrder.filter((u) => u !== key),
        cacheByUser: nextCache,
      };
    });
    void deleteProfileCacheEntry(key);
  },

  clearAllProfileCache: async () => {
    writeStorageStr(STORAGE_KEY_PROFILE_TARGET, null);
    set({
      targetUsername: null,
      cacheOrder: [],
      cacheByUser: {},
      isHydrated: true,
    });
    await clearProfileCacheDb();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('steem-profile-cache-cleared'));
    }
  },

  patchPost: (author, permlink, updater) => {
    const dirtyEntries: Array<[string, ProfileUserCacheEntry]> = [];
    let anyChanged = false;

    set((state) => {
      const userKeys = Object.keys(state.cacheByUser);
      if (userKeys.length === 0) return state;

      const nextCache = { ...state.cacheByUser };

      for (const userKey of userKeys) {
        const entry = state.cacheByUser[userKey];
        const blogRes = patchListByPostKey(entry.blogPosts, author, permlink, updater);
        const postsRes = patchListByPostKey(entry.authorPosts, author, permlink, updater);
        const commentsRes = patchListByPostKey(entry.comments, author, permlink, updater);

        if (blogRes.changed || postsRes.changed || commentsRes.changed) {
          anyChanged = true;
          const updatedEntry = {
            ...entry,
            blogPosts: blogRes.list,
            authorPosts: postsRes.list,
            comments: commentsRes.list,
          };
          nextCache[userKey] = updatedEntry;
          dirtyEntries.push([userKey, updatedEntry]);
        }
      }

      return anyChanged ? { cacheByUser: nextCache } : state;
    });

    for (const [key, entry] of dirtyEntries) {
      void saveProfileCacheEntry(key, entry);
    }
    return dirtyEntries.map(([key]) => key);
  },

  applyOptimisticVote: (author, permlink, weight, voter) => {
    if (!voter) return;
    const cleanVoter = cleanSteemUsername(voter);
    if (!cleanVoter) return;
    get().patchPost(author, permlink, (post) => {
      const existing = post.active_votes || [];
      if (weight === 0) {
        const filtered = existing.filter((v) => cleanSteemUsername(v.voter || '') !== cleanVoter);
        if (filtered.length === existing.length) return post;
        return { ...post, active_votes: filtered };
      }
      const existingIdx = existing.findIndex(
        (v) => cleanSteemUsername(v.voter || '') === cleanVoter,
      );
      if (existingIdx !== -1) {
        const prevVote = existing[existingIdx] || {};
        if (prevVote.weight === weight && prevVote.percent === weight) return post;
        const updated = [...existing];
        updated[existingIdx] = { ...prevVote, weight, percent: weight };
        return { ...post, active_votes: updated };
      }
      return {
        ...post,
        active_votes: [...existing, { voter: cleanVoter, weight, percent: weight }],
      };
    });
  },
}));
