import React, { useCallback, useRef } from 'react';
import { ReaderConfig, SteemPost } from '../../types';
import { useReaderProfileStore } from '../../store/readerProfileStore';

export interface ReaderInboxSliceRef {
  inbox: SteemPost[];
  setInbox: React.Dispatch<React.SetStateAction<SteemPost[]>>;
  showInbox: boolean;
  fetchInbox: (arg1?: boolean | { forceNetwork?: boolean; loadMore?: boolean; silent?: boolean }, silentArg?: boolean) => void;
}

export interface ReaderCurationSliceRef {
  curationPosts: SteemPost[];
  setCurationPosts: React.Dispatch<React.SetStateAction<SteemPost[]>>;
}

interface UseReaderActionsParams {
  currentUser?: string | null;
  config: ReaderConfig;
  posts: SteemPost[];
  setPosts: React.Dispatch<React.SetStateAction<SteemPost[]>>;
  postComments: Record<string, SteemPost[]>;
  setPostComments: React.Dispatch<React.SetStateAction<Record<string, SteemPost[]>>>;
  fetchComments: (author: string, permlink: string) => void;
  setRespondedReplies: (updater: (prev: Record<string, string>) => Record<string, string>) => void;
  applyOptimisticVoteToPosts: (
    list: SteemPost[],
    author: string,
    permlink: string,
    weight: number,
    user?: string | null
  ) => SteemPost[];
  applyOptimisticVoteToComments: (
    commentsMap: Record<string, SteemPost[]>,
    author: string,
    permlink: string,
    weight: number,
    user?: string | null
  ) => Record<string, SteemPost[]>;
  inboxHookRef: React.MutableRefObject<ReaderInboxSliceRef | null>;
  curationHookRef: React.MutableRefObject<ReaderCurationSliceRef | null>;
  onVote: (author: string, permlink: string, weight: number) => Promise<void>;
  onComment: (
    parentAuthor: string,
    parentPermlink: string,
    body: string,
    editPermlink?: string
  ) => Promise<void>;
}

export function useReaderActions({
  currentUser,
  config,
  posts,
  setPosts,
  postComments,
  setPostComments,
  fetchComments,
  setRespondedReplies,
  applyOptimisticVoteToPosts,
  applyOptimisticVoteToComments,
  inboxHookRef,
  curationHookRef,
  onVote,
  onComment,
}: UseReaderActionsParams) {
  const postsRef = useRef(posts);
  postsRef.current = posts;
  const postCommentsRef = useRef(postComments);
  postCommentsRef.current = postComments;
  const configRef = useRef(config);
  configRef.current = config;

  const handleLocalVote = useCallback(async (author: string, permlink: string, weight: number) => {
    setPosts((prev) => applyOptimisticVoteToPosts(prev, author, permlink, weight, currentUser));
    inboxHookRef.current?.setInbox((prev) => applyOptimisticVoteToPosts(prev, author, permlink, weight, currentUser));
    setPostComments((prev) => applyOptimisticVoteToComments(prev, author, permlink, weight, currentUser));
    curationHookRef.current?.setCurationPosts((prev) => applyOptimisticVoteToPosts(prev, author, permlink, weight, currentUser));
    useReaderProfileStore.getState().applyOptimisticVote(author, permlink, weight, currentUser);

    try {
      await onVote(author, permlink, weight);

      if (configRef.current.enableVoteLogging) {
        try {
          const logsStr = localStorage.getItem('steem_vote_logs');
          const logs = logsStr ? JSON.parse(logsStr) : [];
          let isComment = true;
          const foundInPosts = postsRef.current.find((p) => p.author === author && p.permlink === permlink);
          const foundInCuration = curationHookRef.current?.curationPosts.find(
            (p) => p.author === author && p.permlink === permlink
          );
          const foundInInbox = inboxHookRef.current?.inbox.find((p) => p.author === author && p.permlink === permlink);
          const foundInComments = Object.values(postCommentsRef.current)
            .flat()
            .find((p: SteemPost) => p.author === author && p.permlink === permlink);

          const target = foundInPosts || foundInCuration || foundInInbox || foundInComments;
          if (target && target.parent_author === '') {
            isComment = false;
          }

          logs.push({
            author,
            permlink,
            weight: weight / 100,
            isComment,
            timestamp: new Date().toISOString(),
          });
          localStorage.setItem('steem_vote_logs', JSON.stringify(logs));
        } catch (e) {
          console.error('Failed to log vote', e);
        }
      }
    } catch (err) {
      console.error('Vote failed:', err);
    }
  }, [
    applyOptimisticVoteToPosts,
    applyOptimisticVoteToComments,
    currentUser,
    curationHookRef,
    inboxHookRef,
    onVote,
    setPostComments,
    setPosts,
  ]);

  const handleLocalComment = useCallback(async (
    parentAuthor: string,
    parentPermlink: string,
    body: string,
    editPermlink?: string
  ) => {
    try {
      if (!currentUser) {
        alert('Please specify your username in settings first!');
        return;
      }

      const tempPermlink = editPermlink || `re-${parentAuthor.replace(/\./g, '')}-${Date.now()}`;
      const optimisticComment: SteemPost = {
        author: currentUser,
        permlink: tempPermlink,
        category: '',
        title: '',
        body,
        json_metadata: JSON.stringify({ tags: [], app: 'steem-editor', format: 'markdown' }),
        created: new Date().toISOString().replace('Z', ''),
        active_votes: [],
        children: 0,
        parent_author: parentAuthor,
        parent_permlink: parentPermlink,
      };

      setPostComments((prev) => {
        const list = prev[parentPermlink] || [];
        if (list.some((c) => c.permlink === tempPermlink)) return prev;
        return {
          ...prev,
          [parentPermlink]: [...list, optimisticComment],
        };
      });

      setPosts((prev) =>
        prev.map((p) => (p.permlink === parentPermlink ? { ...p, children: p.children + 1 } : p))
      );

      curationHookRef.current?.setCurationPosts((prev) =>
        prev.map((p) => (p.permlink === parentPermlink ? { ...p, children: p.children + 1 } : p))
      );

      try {
        await onComment(parentAuthor, parentPermlink, body, editPermlink);
      } catch (err) {
        setPostComments((prev) => {
          const list = prev[parentPermlink] || [];
          return {
            ...prev,
            [parentPermlink]: list.filter((c) => c.permlink !== tempPermlink),
          };
        });

        setPosts((prev) =>
          prev.map((p) => (p.permlink === parentPermlink ? { ...p, children: Math.max(0, p.children - 1) } : p))
        );

        curationHookRef.current?.setCurationPosts((prev) =>
          prev.map((p) => (p.permlink === parentPermlink ? { ...p, children: Math.max(0, p.children - 1) } : p))
        );

        throw err;
      }

      setRespondedReplies((prev) => ({
        ...prev,
        [parentPermlink]: body,
      }));

      setTimeout(() => {
        fetchComments(parentAuthor, parentPermlink);
      }, 4000);

      if (inboxHookRef.current?.showInbox) {
        setTimeout(() => {
          inboxHookRef.current?.fetchInbox({ forceNetwork: true, silent: true });
        }, 3000);
      }
    } catch (err) {
      console.error('Comment failed:', err);
      throw err;
    }
  }, [
    currentUser,
    curationHookRef,
    fetchComments,
    inboxHookRef,
    onComment,
    setPostComments,
    setPosts,
    setRespondedReplies,
  ]);

  return {
    handleLocalVote,
    handleLocalComment,
  };
}
