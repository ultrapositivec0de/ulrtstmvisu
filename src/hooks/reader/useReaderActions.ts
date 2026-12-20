import React, { useCallback, useRef } from 'react';
import { ReaderConfig, SteemPost } from '../../types';
import { getTranslation, type TranslationKey } from '../../locales';
import {
  applyVoteUpdater,
  incrementChildrenUpdater,
  makePostKey,
  matchesPostKey,
  patchPostAcrossCaches,
  removeVoteUpdater,
} from '../../services/reader/postCachePatcher';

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
  t?: (key: TranslationKey) => string;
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
  inboxHookRef,
  curationHookRef,
  onVote,
  onComment,
  t,
}: UseReaderActionsParams) {
  const postsRef = useRef(posts);
  postsRef.current = posts;
  const postCommentsRef = useRef(postComments);
  postCommentsRef.current = postComments;
  const configRef = useRef(config);
  configRef.current = config;

  const translate = useCallback(
    (key: TranslationKey) => {
      if (t) return t(key);
      const lang =
        (typeof localStorage !== 'undefined' ? localStorage.getItem('steem_lang') : null) || 'uk';
      return getTranslation(lang, key);
    },
    [t],
  );

  const handleLocalVote = useCallback(async (author: string, permlink: string, weight: number) => {
    const patchHandle = currentUser
      ? patchPostAcrossCaches({
          author,
          permlink,
          updater: applyVoteUpdater(currentUser, weight),
          rollbackUpdater: removeVoteUpdater(currentUser),
          source: 'vote',
          setPosts,
          setInbox: inboxHookRef.current?.setInbox,
          setCurationPosts: curationHookRef.current?.setCurationPosts,
          setPostComments,
        })
      : null;

    try {
      await onVote(author, permlink, weight);

      if (configRef.current.enableVoteLogging) {
        try {
          const logsStr = localStorage.getItem('steem_vote_logs');
          const logs = logsStr ? JSON.parse(logsStr) : [];
          let isComment = true;
          const foundInPosts = postsRef.current.find((p) => matchesPostKey(p, author, permlink));
          const foundInCuration = curationHookRef.current?.curationPosts.find((p) =>
            matchesPostKey(p, author, permlink),
          );
          const foundInInbox = inboxHookRef.current?.inbox.find((p) =>
            matchesPostKey(p, author, permlink),
          );
          const foundInComments = Object.values(postCommentsRef.current)
            .flat()
            .find((p: SteemPost) => matchesPostKey(p, author, permlink));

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
      if (patchHandle) {
        await patchHandle.rollback();
      }
      console.error('Vote failed:', err);
    }
  }, [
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
        const msg = translate('readerUsernameRequired');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('steem-app-notify', { detail: { msg, type: 'error' } }));
        }
        return;
      }

      const isEdit = Boolean(editPermlink);
      const commentKey = makePostKey(parentAuthor, parentPermlink);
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

      const prevCommentsSnapshot =
        postCommentsRef.current[commentKey] ?? postCommentsRef.current[parentPermlink] ?? [];

      setPostComments((prev) => {
        const list = prev[commentKey] ?? prev[parentPermlink] ?? [];
        if (isEdit) {
          return {
            ...prev,
            [commentKey]: list.map((c) =>
              matchesPostKey(c, currentUser, tempPermlink) ? { ...c, body } : c,
            ),
          };
        }
        if (list.some((c) => matchesPostKey(c, currentUser, tempPermlink))) return prev;
        return {
          ...prev,
          [commentKey]: [...list, optimisticComment],
        };
      });

      const patchHandle = isEdit
        ? patchPostAcrossCaches({
            author: currentUser,
            permlink: tempPermlink,
            updater: (post) => ({ ...post, body }),
            source: 'comment-edit',
            setPosts,
            setInbox: inboxHookRef.current?.setInbox,
            setCurationPosts: curationHookRef.current?.setCurationPosts,
            setPostComments,
          })
        : patchPostAcrossCaches({
            author: parentAuthor,
            permlink: parentPermlink,
            updater: incrementChildrenUpdater(1),
            rollbackUpdater: incrementChildrenUpdater(-1),
            source: 'comment',
            setPosts,
            setInbox: inboxHookRef.current?.setInbox,
            setCurationPosts: curationHookRef.current?.setCurationPosts,
            setPostComments,
          });

      try {
        await onComment(parentAuthor, parentPermlink, body, editPermlink);
      } catch (err) {
        if (isEdit) {
          setPostComments((prev) => ({
            ...prev,
            [commentKey]: prevCommentsSnapshot,
          }));
        } else {
          setPostComments((prev) => {
            const list = prev[commentKey] ?? prev[parentPermlink] ?? [];
            return {
              ...prev,
              [commentKey]: list.filter((c) => !matchesPostKey(c, currentUser, tempPermlink)),
            };
          });
        }
        await patchHandle.rollback();
        throw err;
      }

      setRespondedReplies((prev) => ({
        ...prev,
        [parentPermlink]: body,
        [commentKey]: body,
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
    translate,
  ]);

  return {
    handleLocalVote,
    handleLocalComment,
  };
}
