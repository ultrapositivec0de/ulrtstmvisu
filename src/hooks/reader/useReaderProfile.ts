import { useState, useEffect, useCallback, useRef } from 'react';
import { AuthType } from '../../types';
import {
  cleanSteemUsername,
  fetchSteemProfile,
  fetchProfileBlog,
  fetchProfilePosts,
  fetchProfileComments,
  fetchProfileFollowers,
  fetchProfileFollowing,
  checkFollowRelationship,
  claimRewardsWithKeyOrKeychain,
} from '../../services/steem/profileService';
import { invalidateRcCache } from '../../services/steem/rcService';
import {
  useReaderProfileStore,
  EMPTY_PROFILE_CACHE_ENTRY,
  ProfileTab,
  FollowSubTab,
} from '../../store/readerProfileStore';

export type { ProfileTab, FollowSubTab };

interface UseReaderProfileParams {
  targetUsername: string | null;
  currentUser?: string | null;
  authType?: AuthType | 'VAULT';
  autoLoadOnTab?: boolean;
  onFollowUser?: (username: string, follow?: boolean) => Promise<void>;
  onClaimRewards?: (
    rewardSteem: string,
    rewardSbd: string,
    rewardVests: string,
  ) => Promise<void>;
}

const POST_PAGE_SIZE = 15;
const FOLLOW_PAGE_SIZE = 30;

export function useReaderProfile({
  targetUsername,
  currentUser,
  authType = 'KEYCHAIN',
  autoLoadOnTab = true,
  onFollowUser,
  onClaimRewards,
}: UseReaderProfileParams) {
  const storeTargetUsername = useReaderProfileStore((s) => s.targetUsername);
  const isHydrated = useReaderProfileStore((s) => s.isHydrated);
  const hydrateFromDb = useReaderProfileStore((s) => s.hydrateFromDb);

  const effectiveUsername = cleanSteemUsername(
    targetUsername || storeTargetUsername || currentUser || '',
  );

  const activeTab = useReaderProfileStore((s) => s.activeTab);
  const setActiveTab = useReaderProfileStore((s) => s.setActiveTab);
  const followSubTab = useReaderProfileStore((s) => s.followSubTab);
  const setFollowSubTab = useReaderProfileStore((s) => s.setFollowSubTab);
  const cachedEntry = useReaderProfileStore((s) =>
    effectiveUsername ? s.cacheByUser[effectiveUsername] : undefined,
  );
  const setUserCache = useReaderProfileStore((s) => s.setUserCache);

  const entry = cachedEntry || EMPTY_PROFILE_CACHE_ENTRY;

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [followActionLoading, setFollowActionLoading] = useState(false);
  const [claimingRewards, setClaimingRewards] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimSuccess, setClaimSuccess] = useState(false);

  const [blogLoading, setBlogLoading] = useState(false);
  const [postsLoading, setPostsLoading] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [followersLoading, setFollowersLoading] = useState(false);
  const [followingLoading, setFollowingLoading] = useState(false);

  const requestIdRef = useRef(0);

  const loadProfileData = useCallback(
    async (userToLoad: string, forceRefresh = false) => {
      const clean = cleanSteemUsername(userToLoad);
      if (!clean) return false;

      const reqId = ++requestIdRef.current;
      setLoadingProfile(true);
      setUserCache(clean, { profileError: null });

      try {
        const [prof, rel] = await Promise.all([
          fetchSteemProfile(clean, forceRefresh),
          currentUser && cleanSteemUsername(currentUser) !== clean
            ? checkFollowRelationship(currentUser, clean)
            : Promise.resolve({ isFollowing: false, isMuted: false }),
        ]);

        if (requestIdRef.current !== reqId) return false;

        if (!prof) {
          setUserCache(clean, {
            profile: null,
            profileError: 'Account not found',
            lastFetchedAt: Date.now(),
          });
          return false;
        }

        setUserCache(clean, {
          profile: prof,
          profileError: null,
          isFollowing: rel.isFollowing,
          isMuted: rel.isMuted,
          lastFetchedAt: Date.now(),
        });
        return true;
      } catch (err: any) {
        if (requestIdRef.current !== reqId) return false;
        setUserCache(clean, {
          profileError: err?.message || 'Failed to load profile',
        });
        return false;
      } finally {
        if (requestIdRef.current === reqId) {
          setLoadingProfile(false);
        }
      }
    },
    [currentUser, setUserCache],
  );

  const loadBlog = useCallback(
    async (reset = false, targetOverride?: string) => {
      const user = cleanSteemUsername(targetOverride || effectiveUsername);
      if (!user) return;
      const storeEntry = useReaderProfileStore.getState().cacheByUser[user] || EMPTY_PROFILE_CACHE_ENTRY;
      const last =
        !reset && storeEntry.blogPosts.length > 0
          ? storeEntry.blogPosts[storeEntry.blogPosts.length - 1]
          : null;

      setBlogLoading(true);
      try {
        const raw = await fetchProfileBlog(
          user,
          last ? last.author : '',
          last ? last.permlink : '',
          POST_PAGE_SIZE + (last ? 1 : 0),
        );
        const items = last ? raw.slice(1) : raw;
        const tabKey = `${user}:blog:`;
        setUserCache(user, (prev) => ({
          ...prev,
          blogPosts: reset ? items : [...prev.blogPosts, ...items],
          blogHasMore: raw.length >= POST_PAGE_SIZE + (last ? 1 : 0),
          loadedTabs: { ...prev.loadedTabs, [tabKey]: true },
        }));
      } catch (err) {
        console.error('[useReaderProfile] Failed to load blog:', err);
      } finally {
        setBlogLoading(false);
      }
    },
    [effectiveUsername, setUserCache],
  );

  const loadAuthorPosts = useCallback(
    async (reset = false, targetOverride?: string) => {
      const user = cleanSteemUsername(targetOverride || effectiveUsername);
      if (!user) return;
      const storeEntry = useReaderProfileStore.getState().cacheByUser[user] || EMPTY_PROFILE_CACHE_ENTRY;
      const last =
        !reset && storeEntry.authorPosts.length > 0
          ? storeEntry.authorPosts[storeEntry.authorPosts.length - 1]
          : null;

      setPostsLoading(true);
      try {
        const raw = await fetchProfilePosts(
          user,
          last ? last.permlink : '',
          last ? last.created : '2035-01-01T00:00:00',
          POST_PAGE_SIZE + (last ? 1 : 0),
        );
        const items = last ? raw.slice(1) : raw;
        const tabKey = `${user}:posts:`;
        setUserCache(user, (prev) => ({
          ...prev,
          authorPosts: reset ? items : [...prev.authorPosts, ...items],
          postsHasMore: raw.length >= POST_PAGE_SIZE + (last ? 1 : 0),
          loadedTabs: { ...prev.loadedTabs, [tabKey]: true },
        }));
      } catch (err) {
        console.error('[useReaderProfile] Failed to load posts:', err);
      } finally {
        setPostsLoading(false);
      }
    },
    [effectiveUsername, setUserCache],
  );

  const loadComments = useCallback(
    async (reset = false, targetOverride?: string) => {
      const user = cleanSteemUsername(targetOverride || effectiveUsername);
      if (!user) return;
      const storeEntry = useReaderProfileStore.getState().cacheByUser[user] || EMPTY_PROFILE_CACHE_ENTRY;
      const last =
        !reset && storeEntry.comments.length > 0
          ? storeEntry.comments[storeEntry.comments.length - 1]
          : null;

      setCommentsLoading(true);
      try {
        const raw = await fetchProfileComments(
          user,
          last ? last.author : user,
          last ? last.permlink : '',
          POST_PAGE_SIZE + (last ? 1 : 0),
        );
        const items = last ? raw.slice(1) : raw;
        const tabKey = `${user}:comments:`;
        setUserCache(user, (prev) => ({
          ...prev,
          comments: reset ? items : [...prev.comments, ...items],
          commentsHasMore: raw.length >= POST_PAGE_SIZE + (last ? 1 : 0),
          loadedTabs: { ...prev.loadedTabs, [tabKey]: true },
        }));
      } catch (err) {
        console.error('[useReaderProfile] Failed to load comments:', err);
      } finally {
        setCommentsLoading(false);
      }
    },
    [effectiveUsername, setUserCache],
  );

  const loadFollowers = useCallback(
    async (reset = false, targetOverride?: string) => {
      const user = cleanSteemUsername(targetOverride || effectiveUsername);
      if (!user) return;
      const storeEntry = useReaderProfileStore.getState().cacheByUser[user] || EMPTY_PROFILE_CACHE_ENTRY;
      const last =
        !reset && storeEntry.followers.length > 0
          ? storeEntry.followers[storeEntry.followers.length - 1]
          : null;

      setFollowersLoading(true);
      try {
        const raw = await fetchProfileFollowers(
          user,
          last ? last.follower : '',
          FOLLOW_PAGE_SIZE + (last ? 1 : 0),
        );
        const items = last ? raw.slice(1) : raw;
        const tabKey = `${user}:follows:followers`;
        setUserCache(user, (prev) => ({
          ...prev,
          followers: reset ? items : [...prev.followers, ...items],
          followersHasMore: raw.length >= FOLLOW_PAGE_SIZE + (last ? 1 : 0),
          loadedTabs: { ...prev.loadedTabs, [tabKey]: true },
        }));
      } catch (err) {
        console.error('[useReaderProfile] Failed to load followers:', err);
      } finally {
        setFollowersLoading(false);
      }
    },
    [effectiveUsername, setUserCache],
  );

  const loadFollowing = useCallback(
    async (reset = false, targetOverride?: string) => {
      const user = cleanSteemUsername(targetOverride || effectiveUsername);
      if (!user) return;
      const storeEntry = useReaderProfileStore.getState().cacheByUser[user] || EMPTY_PROFILE_CACHE_ENTRY;
      const last =
        !reset && storeEntry.following.length > 0
          ? storeEntry.following[storeEntry.following.length - 1]
          : null;

      setFollowingLoading(true);
      try {
        const raw = await fetchProfileFollowing(
          user,
          last ? last.following : '',
          FOLLOW_PAGE_SIZE + (last ? 1 : 0),
        );
        const items = last ? raw.slice(1) : raw;
        const tabKey = `${user}:follows:following`;
        setUserCache(user, (prev) => ({
          ...prev,
          following: reset ? items : [...prev.following, ...items],
          followingHasMore: raw.length >= FOLLOW_PAGE_SIZE + (last ? 1 : 0),
          loadedTabs: { ...prev.loadedTabs, [tabKey]: true },
        }));
      } catch (err) {
        console.error('[useReaderProfile] Failed to load following:', err);
      } finally {
        setFollowingLoading(false);
      }
    },
    [effectiveUsername, setUserCache],
  );

  const loadActiveTabForUser = useCallback(
    (user: string, forceReset = false) => {
      if (!user) return;
      const tabKey = `${user}:${activeTab}:${activeTab === 'follows' ? followSubTab : ''}`;
      const existing = useReaderProfileStore.getState().cacheByUser[user];
      if (!forceReset && existing?.loadedTabs?.[tabKey]) return;

      if (activeTab === 'blog') void loadBlog(true, user);
      else if (activeTab === 'posts') void loadAuthorPosts(true, user);
      else if (activeTab === 'comments') void loadComments(true, user);
      else if (activeTab === 'follows') {
        if (followSubTab === 'followers') void loadFollowers(true, user);
        else void loadFollowing(true, user);
      }
    },
    [
      activeTab,
      followSubTab,
      loadBlog,
      loadAuthorPosts,
      loadComments,
      loadFollowers,
      loadFollowing,
    ],
  );

  const loadProfileNow = useCallback(
    async (userOverride?: string) => {
      const target = cleanSteemUsername(userOverride || effectiveUsername);
      if (!target) return;
      const existing = useReaderProfileStore.getState().cacheByUser[target];
      if (existing?.profile) {
        loadActiveTabForUser(target, false);
        return;
      }
      const ok = await loadProfileData(target, false);
      if (ok) {
        loadActiveTabForUser(target, false);
      }
    },
    [effectiveUsername, loadProfileData, loadActiveTabForUser],
  );

  useEffect(() => {
    if (!isHydrated) {
      void hydrateFromDb();
    }
  }, [isHydrated, hydrateFromDb]);

  useEffect(() => {
    setClaimError(null);
    setClaimSuccess(false);
    if (!isHydrated || !effectiveUsername) return;

    const existing = useReaderProfileStore.getState().cacheByUser[effectiveUsername];
    if (existing?.profile) return;
    if (!autoLoadOnTab) return;

    void loadProfileData(effectiveUsername, false);
  }, [isHydrated, effectiveUsername, autoLoadOnTab, loadProfileData]);

  useEffect(() => {
    if (!isHydrated || !effectiveUsername) return;
    const existing = useReaderProfileStore.getState().cacheByUser[effectiveUsername];
    if (!existing?.profile && !autoLoadOnTab) return;
    loadActiveTabForUser(effectiveUsername, false);
  }, [
    isHydrated,
    effectiveUsername,
    activeTab,
    followSubTab,
    autoLoadOnTab,
    cachedEntry?.profile,
    loadActiveTabForUser,
  ]);

  const refreshProfile = useCallback(async () => {
    if (!effectiveUsername) return;
    setUserCache(effectiveUsername, (prev) => ({
      ...prev,
      loadedTabs: {},
    }));
    const ok = await loadProfileData(effectiveUsername, true);
    if (ok) {
      loadActiveTabForUser(effectiveUsername, true);
    }
  }, [effectiveUsername, setUserCache, loadProfileData, loadActiveTabForUser]);

  const setIsMuted = useCallback(
    (muted: boolean) => {
      if (!effectiveUsername) return;
      setUserCache(effectiveUsername, { isMuted: muted });
    },
    [effectiveUsername, setUserCache],
  );

  const handleToggleFollow = useCallback(async () => {
    if (!entry.profile || !onFollowUser || followActionLoading) return;
    const nextFollow = !entry.isFollowing;
    const targetName = entry.profile.username;
    setFollowActionLoading(true);
    try {
      await onFollowUser(targetName, nextFollow);
      setUserCache(targetName, (prev) => ({
        ...prev,
        isFollowing: nextFollow,
        profile: prev.profile
          ? {
              ...prev.profile,
              followersCount: Math.max(
                0,
                prev.profile.followersCount + (nextFollow ? 1 : -1),
              ),
            }
          : prev.profile,
      }));
    } finally {
      setFollowActionLoading(false);
    }
  }, [entry.profile, entry.isFollowing, onFollowUser, followActionLoading, setUserCache]);

  const handleClaimRewards = useCallback(async () => {
    const prof = entry.profile;
    if (!prof || !prof.hasClaimableRewards || claimingRewards) return;
    setClaimingRewards(true);
    setClaimError(null);
    setClaimSuccess(false);

    try {
      if (onClaimRewards) {
        await onClaimRewards(prof.rewardSteem, prof.rewardSbd, prof.rewardVests);
      } else {
        await claimRewardsWithKeyOrKeychain({
          account: prof.username,
          rewardSteem: prof.rewardSteem,
          rewardSbd: prof.rewardSbd,
          rewardVests: prof.rewardVests,
          authType,
        });
      }

      setClaimSuccess(true);
      invalidateRcCache(prof.username);

      setUserCache(prof.username, (prev) => ({
        ...prev,
        profile: prev.profile
          ? {
              ...prev.profile,
              ownSp: prev.profile.ownSp + prev.profile.rewardVestingSteemNum,
              effectiveSp: prev.profile.effectiveSp + prev.profile.rewardVestingSteemNum,
              rewardSteem: '0.000 STEEM',
              rewardSbd: '0.000 SBD',
              rewardVests: '0.000000 VESTS',
              rewardVestingSteem: '0.000 STEEM',
              rewardSteemNum: 0,
              rewardSbdNum: 0,
              rewardVestingSteemNum: 0,
              hasClaimableRewards: false,
            }
          : prev.profile,
      }));

      setTimeout(() => {
        void loadProfileData(prof.username, true);
      }, 3500);
    } catch (err: any) {
      setClaimError(err?.message || String(err));
    } finally {
      setClaimingRewards(false);
    }
  }, [entry.profile, claimingRewards, onClaimRewards, authType, setUserCache, loadProfileData]);

  return {
    effectiveUsername,
    activeTab,
    setActiveTab,
    followSubTab,
    setFollowSubTab,
    profile: entry.profile,
    loadingProfile,
    profileError: entry.profileError,
    isFollowing: entry.isFollowing,
    isMuted: entry.isMuted,
    setIsMuted,
    followActionLoading,
    claimingRewards,
    claimError,
    claimSuccess,
    blogPosts: entry.blogPosts,
    blogLoading,
    blogHasMore: entry.blogHasMore,
    loadMoreBlog: () => loadBlog(false),
    authorPosts: entry.authorPosts,
    postsLoading,
    postsHasMore: entry.postsHasMore,
    loadMorePosts: () => loadAuthorPosts(false),
    comments: entry.comments,
    commentsLoading,
    commentsHasMore: entry.commentsHasMore,
    loadMoreComments: () => loadComments(false),
    followers: entry.followers,
    followersLoading,
    followersHasMore: entry.followersHasMore,
    loadMoreFollowers: () => loadFollowers(false),
    following: entry.following,
    followingLoading,
    followingHasMore: entry.followingHasMore,
    loadMoreFollowing: () => loadFollowing(false),
    loadProfileNow,
    refreshProfile,
    handleToggleFollow,
    handleClaimRewards,
  };
}
