import React, { useEffect, useCallback, useRef } from 'react';
import { SteemPost } from '../../types';
import { useDeviceStore } from '../../store/deviceStore';
import { useReaderStore } from '../../store/readerStore';
import { useAuthSessionStore } from '../../store/authSessionStore';
import { useNotificationsStore } from '../../store/notificationsStore';
import { useEditorUiStore } from '../../store/editorUiStore';
import { useModalStore } from '../../store/modalStore';
import { useTranslation } from '../useTranslation';
import { renderReaderContent } from '../../utils/reader/renderReaderContent';
import { useReaderFeedData } from './useReaderFeedData';
import { useReaderCuration } from './useReaderCuration';
import { useReaderInbox } from './useReaderInbox';
import { useReaderInteraction } from './useReaderInteraction';
import { useReaderActions, ReaderInboxSliceRef, ReaderCurationSliceRef } from './useReaderActions';
import { callWithFallback } from '../../lib/steem';

export interface UseReaderOrchestrationParams {
  editorFontSize?: number;
  setEditorFontSize?: (size: number | ((prev: number) => number)) => void;
  onEditPost: (post: SteemPost) => void;
  onComment: (
    parentAuthor: string,
    parentPermlink: string,
    body: string,
    editPermlink?: string
  ) => Promise<void>;
  onVote: (author: string, permlink: string, weight: number) => Promise<void>;
  onUploadImage?: (file: File) => Promise<string>;
  onDeleteComment?: (author: string, permlink: string) => Promise<void>;
  onMuteUser?: (author: string, mute?: boolean) => Promise<void>;
  onFollowUser?: (author: string, follow?: boolean) => Promise<void>;
  onClaimRewards?: (rewardSteem: string, rewardSbd: string, rewardVests: string) => Promise<void>;
  onSelectAccount?: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
}

export function useReaderOrchestration({
  editorFontSize,
  setEditorFontSize,
  onEditPost,
  onComment,
  onVote,
  onUploadImage,
  onDeleteComment,
  onMuteUser,
  onFollowUser,
  onClaimRewards,
  onSelectAccount,
}: UseReaderOrchestrationParams) {
  const mainScrollRef = useRef<HTMLDivElement>(null);
  const { t, lang } = useTranslation();

  const authType = useAuthSessionStore((s) => s.authType);
  const username = useAuthSessionStore((s) => s.username);
  const selectedVaultUser = useAuthSessionStore((s) => s.selectedVaultUser);
  const currentUser = authType === 'VAULT' ? (selectedVaultUser || username) : username;

  const mutedUsers = useNotificationsStore((s) => s.mutedUsers);
  const rawInboxData = useNotificationsStore((s) => s.rawNotifications);
  const targetReaderPost = useEditorUiStore((s) => s.targetReaderPost);

  const config = useReaderStore((s) => s.config);
  const setConfig = useReaderStore((s) => s.setConfig);
  const respondedReplies = useReaderStore((s) => s.respondedReplies);
  const setRespondedReplies = useReaderStore((s) => s.setRespondedReplies);
  const viewMode = useReaderStore((s) => s.viewMode);
  const setViewMode = useReaderStore((s) => s.setViewMode);
  const isReaderHeaderOpen = useReaderStore((s) => s.isReaderHeaderOpen);
  const setIsReaderHeaderOpen = useReaderStore((s) => s.setIsReaderHeaderOpen);
  const showQuickPanel = useReaderStore((s) => s.showQuickPanel);
  const setShowQuickPanel = useReaderStore((s) => s.setShowQuickPanel);
  const voteWeight = useReaderStore((s) => s.voteWeight);
  const setVoteWeight = useReaderStore((s) => s.setVoteWeight);
  const revealedImages = useReaderStore((s) => s.revealedImages);
  const setRevealedImages = useReaderStore((s) => s.setRevealedImages);

  const showMutedManager = useReaderStore((s) => s.showMutedManager);
  const setShowMutedManager = useReaderStore((s) => s.setShowMutedManager);
  const loadingMutedManager = useReaderStore((s) => s.loadingMutedManager);
  const setLoadingMutedManager = useReaderStore((s) => s.setLoadingMutedManager);
  const fetchedMutedUsers = useReaderStore((s) => s.fetchedMutedUsers);
  const setFetchedMutedUsers = useReaderStore((s) => s.setFetchedMutedUsers);

  const applyOptimisticVoteToPosts = useReaderStore((s) => s.applyOptimisticVoteToPosts);
  const applyOptimisticVoteToComments = useReaderStore((s) => s.applyOptimisticVoteToComments);

  const showMobileBottomBar = useDeviceStore((s) => s.showMobileBottomBar);
  const isMobileLayout = useDeviceStore((s) => s.isMobileLayout);
  const mutedUsersRef = useRef<string[]>(mutedUsers);
  mutedUsersRef.current = mutedUsers;

  useEffect(() => {
    if (viewMode === 'curation') {
      setIsReaderHeaderOpen(false);
    } else {
      setIsReaderHeaderOpen(true);
    }
  }, [viewMode, setIsReaderHeaderOpen]);

  const currentFontSize = editorFontSize ?? config.fontSize;

  const handleDecreaseFontSize = useCallback(() => {
    if (setEditorFontSize) {
      setEditorFontSize((prev) => Math.max(10, prev - 1));
    } else {
      setConfig((c) => ({ ...c, fontSize: Math.max(10, c.fontSize - 1) }));
    }
  }, [setEditorFontSize, setConfig]);

  const handleIncreaseFontSize = useCallback(() => {
    if (setEditorFontSize) {
      setEditorFontSize((prev) => Math.min(32, prev + 1));
    } else {
      setConfig((c) => ({ ...c, fontSize: Math.min(32, c.fontSize + 1) }));
    }
  }, [setEditorFontSize, setConfig]);

  const feedHook = useReaderFeedData({
    config,
    setConfig,
    mutedUsers: mutedUsersRef.current,
    setShowQuickPanel,
  });

  const inboxHookRef = useRef<ReaderInboxSliceRef | null>(null);
  const curationHookRef = useRef<ReaderCurationSliceRef | null>(null);

  const { handleLocalVote, handleLocalComment } = useReaderActions({
    currentUser,
    config,
    posts: feedHook.posts,
    setPosts: feedHook.setPosts,
    postComments: feedHook.postComments,
    setPostComments: feedHook.setPostComments,
    fetchComments: feedHook.fetchComments,
    setRespondedReplies,
    applyOptimisticVoteToPosts,
    applyOptimisticVoteToComments,
    inboxHookRef,
    curationHookRef,
    onVote,
    onComment,
    t,
  });

  const curationHook = useReaderCuration({
    currentUser,
    config,
    mutedUsers: mutedUsersRef.current,
    voteWeight,
    handleLocalVote,
    handleLocalComment,
    setRespondedReplies,
    setShowQuickPanel,
    t,
  });
  curationHookRef.current = curationHook;

  const handleJumpToFeedPost = useCallback(
    async (target: {
      author: string;
      permlink: string;
      commentAuthor?: string;
      commentPermlink?: string;
    }) => {
      const store = useReaderStore.getState();
      store.setViewMode('feed');

      let rootAuthor = target.author;
      let rootPermlink = target.permlink;
      const existing = feedHook.posts.find(
        (p) => p.author === rootAuthor && p.permlink === rootPermlink,
      );

      let postToExpand = existing;
      if (!postToExpand) {
        try {
          const fetched: SteemPost | null = await callWithFallback(
            'condenser_api.get_content',
            [rootAuthor, rootPermlink],
          );
          if (fetched && fetched.author && fetched.permlink) {
            const ext = fetched as SteemPost & { root_author?: string; root_permlink?: string };
            if (ext.root_author && ext.root_permlink && (ext.root_author !== rootAuthor || ext.root_permlink !== rootPermlink)) {
              const rootFetched: SteemPost | null = await callWithFallback(
                'condenser_api.get_content',
                [ext.root_author, ext.root_permlink],
              ).catch(() => null);
              if (rootFetched?.author && rootFetched?.permlink) {
                rootAuthor = rootFetched.author;
                rootPermlink = rootFetched.permlink;
                postToExpand = rootFetched;
              } else {
                postToExpand = fetched;
              }
            } else {
              postToExpand = fetched;
            }
          }
        } catch {
          // Ignore RPC lookup failure; still try expanding known key
        }
      }

      if (postToExpand) {
        feedHook.setPosts((prev) => {
          const key = `${postToExpand!.author}/${postToExpand!.permlink}`;
          if (prev.some((p) => `${p.author}/${p.permlink}` === key)) return prev;
          return [postToExpand!, ...prev];
        });
      }

      const expandKey = `${rootAuthor}/${rootPermlink}`;
      store.setExpandedPosts((prev) => {
        const next = new Set(prev);
        next.add(expandKey);
        return next;
      });
      feedHook.fetchComments(rootAuthor, rootPermlink);
    },
    [feedHook],
  );

  const inboxHook = useReaderInbox({
    currentUser,
    config,
    mutedUsers: mutedUsersRef.current,
    rawInboxData,
    targetReaderPost,
    setRespondedReplies,
    onJumpToFeedPost: handleJumpToFeedPost,
  });
  inboxHookRef.current = inboxHook;

  const interactionHook = useReaderInteraction({
    commentingPost: feedHook.commentingPost,
    setCommentingPost: feedHook.setCommentingPost,
    viewMode,
    setSelectedForVote: curationHook.setSelectedForVote,
    setIndividualComments: curationHook.setIndividualComments,
    setCommentBody: feedHook.setCommentBody,
  });

  useEffect(() => {
    if (config.excludeMuted && mutedUsers.length > 0) {
      curationHook.setCurationPosts((prev) => prev.filter((p) => !mutedUsers.includes(p.author)));
      feedHook.setPosts((prev) => prev.filter((p) => !mutedUsers.includes(p.author)));
      inboxHook.setInbox((prev) => prev.filter((p) => !mutedUsers.includes(p.author)));
      feedHook.setPostComments((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const k in next) {
          const originalLen = next[k].length;
          next[k] = next[k].filter((c) => !mutedUsers.includes(c.author));
          if (next[k].length !== originalLen) changed = true;
        }
        return changed ? next : prev;
      });
    }
  }, [mutedUsers, config.excludeMuted]);

  const {
    setSelectedText,
    setQuotePosition,
    setFloatingCommentBody,
    setShowPreview,
  } = interactionHook;

  useEffect(() => {
    if (!feedHook.commentingPost) {
      setSelectedText('');
      setQuotePosition(null);
      setFloatingCommentBody('');
      setShowPreview(false);
    }
  }, [feedHook.commentingPost, setSelectedText, setQuotePosition, setFloatingCommentBody, setShowPreview]);

  const handleEdit = useCallback((post: SteemPost) => {
    onEditPost(post);
  }, [onEditPost]);

  const renderContent = useCallback((body: string, permlink?: string) => {
    return renderReaderContent({
      body,
      permlink,
      loadImages: config.loadImages !== false,
      revealedImages,
      blockedPlaceholderText: t('imageHiddenBlocked'),
    });
  }, [config.loadImages, revealedImages, t]);

  const scrollToTop = useCallback(() => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const onOpenVaultManager = useCallback(() => {
    useModalStore.getState().setActiveModal('keys');
  }, []);

  const refilterAll = useCallback((nextCfg: typeof config) => {
    feedHook.refilterExistingFeed(nextCfg, mutedUsersRef.current);
    curationHook.refilterCurationPosts(nextCfg, mutedUsersRef.current);
  }, [feedHook, curationHook]);

  return {
    mainScrollRef,
    lang,
    t,
    currentUser,
    mutedUsers,
    config,
    setConfig,
    respondedReplies,
    viewMode,
    setViewMode,
    isReaderHeaderOpen,
    setIsReaderHeaderOpen,
    showQuickPanel,
    setShowQuickPanel,
    voteWeight,
    setVoteWeight,
    revealedImages,
    setRevealedImages,
    showMutedManager,
    setShowMutedManager,
    loadingMutedManager,
    setLoadingMutedManager,
    fetchedMutedUsers,
    setFetchedMutedUsers,
    showMobileBottomBar,
    isMobileLayout,
    mutedUsersRef,
    currentFontSize,
    handleDecreaseFontSize,
    handleIncreaseFontSize,
    feedHook,
    curationHook,
    inboxHook,
    interactionHook,
    handleLocalVote,
    handleLocalComment,
    handleEdit,
    renderContent,
    scrollToTop,
    onUploadImage,
    onDeleteComment,
    onMuteUser,
    onFollowUser,
    onClaimRewards,
    onSelectAccount,
    onOpenVaultManager,
    refilterAll,
  };
}
