import { useState, useEffect, useRef, useCallback } from "react";
import { SteemPost, ReaderConfig } from "../../types";
import { callWithFallback } from "../../lib/steem";
import { usePerformanceStore } from "../../store/performanceStore";
import { useReaderStore } from "../../store/readerStore";
import { TargetReaderPost } from "../../store/editorUiStore";
import {
  buildDiscussionChildrenMap,
  filterRepliesByConfig,
  makeNodeKey,
  normalizeDiscussionResponse,
  stripDuplicateRootFromReplies,
} from "../../utils/reader/inboxTree";

interface UseReaderInboxProps {
  currentUser?: string | null;
  config: ReaderConfig;
  mutedUsers: string[];
  rawInboxData?: SteemPost[];
  targetReaderPost?: TargetReaderPost | null;
  setRespondedReplies: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onJumpToFeedPost?: (target: {
    author: string;
    permlink: string;
    commentAuthor?: string;
    commentPermlink?: string;
  }) => Promise<void> | void;
}

export function useReaderInbox({
  currentUser,
  config,
  mutedUsers,
  rawInboxData,
  targetReaderPost,
  setRespondedReplies,
  onJumpToFeedPost,
}: UseReaderInboxProps) {
  const showInbox = useReaderStore((s) => s.showInbox);
  const setShowInbox = useReaderStore((s) => s.setShowInbox);
  const [inbox, setInbox] = useState<SteemPost[]>([]);
  const hiddenReplies = useReaderStore((s) => s.hiddenReplies);
  const setHiddenReplies = useReaderStore((s) => s.setHiddenReplies);
  const [inboxLimit, setInboxLimit] = useState(50);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [isRefreshingInbox, setIsRefreshingInbox] = useState(false);
  const [hasAutoFetchedInbox, setHasAutoFetchedInbox] = useState(false);

  const [parentContext, setParentContext] = useState<Record<string, SteemPost>>({});
  const [discussionNodes, setDiscussionNodes] = useState<Record<string, SteemPost>>({});
  const [loadingDiscussions, setLoadingDiscussions] = useState<Set<string>>(new Set());
  const [expandedInboxThreads, setExpandedInboxThreads] = useState<Set<string>>(new Set());
  const [loadingContext, setLoadingContext] = useState<Set<string>>(new Set());
  const [failedContextKeys, setFailedContextKeys] = useState<Set<string>>(new Set());
  const [contextModalTarget, setContextModalTarget] = useState<SteemPost | null>(null);

  const [threads, setThreads] = useState<Record<string, SteemPost[]>>({});
  const [loadingThreads, setLoadingThreads] = useState<Set<string>>(new Set());
  const [editingReply, setEditingReply] = useState<{
    permlink: string;
    body: string;
  } | null>(null);
  const [showMyReplies, setShowMyReplies] = useState<Set<string>>(new Set());
  const [replyingTo, setReplyingTo] = useState<SteemPost | null>(null);
  const [floatingCommentBody, setFloatingCommentBody] = useState("");

  // Refs prevent cyclic auto-fetch effect re-runs when context maps update
  const parentContextRef = useRef<Record<string, SteemPost>>(parentContext);
  parentContextRef.current = parentContext;
  const loadingContextRef = useRef<Set<string>>(loadingContext);
  loadingContextRef.current = loadingContext;
  const failedContextRef = useRef<Set<string>>(failedContextKeys);
  failedContextRef.current = failedContextKeys;
  const loadingDiscussionsRef = useRef<Set<string>>(loadingDiscussions);
  loadingDiscussionsRef.current = loadingDiscussions;
  const discussionNodesRef = useRef<Record<string, SteemPost>>(discussionNodes);
  discussionNodesRef.current = discussionNodes;

  const unreadRepliesCount = inbox.filter((r) => !hiddenReplies.has(r.permlink)).length;
  const childrenByParent = buildDiscussionChildrenMap(discussionNodes);

  const fetchInbox = async (
    arg1: boolean | { forceNetwork?: boolean; loadMore?: boolean; silent?: boolean } = false,
    silentArg: boolean = false,
  ): Promise<boolean> => {
    if (!currentUser) return false;

    const opts =
      typeof arg1 === "object" && arg1 !== null
        ? arg1
        : { loadMore: Boolean(arg1), silent: Boolean(silentArg), forceNetwork: false };
    const more = Boolean(opts.loadMore);
    const silent = Boolean(opts.silent);
    const forceNetwork = Boolean(opts.forceNetwork);

    const newLimit = Math.min(more ? inboxLimit + 50 : Math.max(inboxLimit, 50), 100);
    if (more) setInboxLimit(newLimit);

    if (silent) setIsRefreshingInbox(true);
    else setLoadingInbox(true);

    try {
      let results: SteemPost[] = [];

      if (!more && !forceNetwork && rawInboxData && rawInboxData.length > 0) {
        results = rawInboxData;
      } else {
        results = await callWithFallback("bridge.get_account_posts", {
          sort: "replies",
          account: currentUser,
          limit: newLimit,
        }).catch(() => null);

        if (!results) {
          const state = await callWithFallback("condenser_api.get_state", [
            `/@${currentUser}/recent-replies`,
          ]).catch(() => null);

          if (state && state.content) {
            results = Object.values(state.content) as SteemPost[];
            results = results.filter(
              (p) => p.parent_author === currentUser || p.author !== currentUser,
            );
            results.sort(
              (a, b) => new Date(b.created).getTime() - new Date(a.created).getTime(),
            );
          } else {
            results = [];
          }
        }
      }

      // Guard against RPC node errors in account_history so inbox replies always load
      const myComments: SteemPost[] = await callWithFallback(
        "condenser_api.get_account_history",
        [currentUser, -1, 100],
      )
        .then((res: unknown) =>
          Array.isArray(res)
            ? res
                .filter((op: unknown) => {
                  const tuple = op as [number, { op?: [string, SteemPost] }];
                  return tuple?.[1]?.op?.[0] === "comment";
                })
                .map((op: unknown) => (op as [number, { op: [string, SteemPost] }])[1].op[1])
            : [],
        )
        .catch(() => []);

      const replies = filterRepliesByConfig(
        (results as SteemPost[]).filter((p: SteemPost) => p.author !== currentUser),
        config,
        mutedUsers,
      ).sort(
        (a: SteemPost, b: SteemPost) =>
          new Date(b.created).getTime() - new Date(a.created).getTime(),
      );

      setRespondedReplies((prev) => {
        const next = { ...prev };
        myComments.forEach((c) => {
          if (c.author === currentUser && c.parent_permlink) {
            next[c.parent_permlink] = c.body;
          }
        });
        return next;
      });

      const uniqueReplies = replies.filter(
        (p, index, self) =>
          index === self.findIndex((t) => t.author === p.author && t.permlink === p.permlink),
      );

      setInbox(uniqueReplies);
      return uniqueReplies.some((r) => !hiddenReplies.has(r.permlink));
    } catch (err) {
      console.error("Failed to fetch inbox:", err);
      return false;
    } finally {
      setLoadingInbox(false);
      setIsRefreshingInbox(false);
    }
  };

  const fetchParentContext = useCallback(async (author: string, permlink: string, force = false) => {
    if (!author || !permlink) return;
    const key = makeNodeKey(author, permlink);
    if (loadingContextRef.current.has(key)) return;
    if (!force && parentContextRef.current[key]) return;

    loadingContextRef.current.add(key);
    setLoadingContext((prev) => new Set(prev).add(key));
    setFailedContextKeys((prev) => {
      if (!prev.has(key)) return prev;
      const next = new Set(prev);
      next.delete(key);
      return next;
    });

    try {
      const result: SteemPost | null = await callWithFallback("condenser_api.get_content", [
        author,
        permlink,
      ]);
      if (result && result.author && result.permlink) {
        setParentContext((prev) => ({ ...prev, [key]: result }));
        setDiscussionNodes((prev) => ({ ...prev, [key]: result }));
      } else {
        setFailedContextKeys((prev) => new Set(prev).add(key));
      }
    } catch (err) {
      console.error("Failed to fetch context:", err);
      setFailedContextKeys((prev) => new Set(prev).add(key));
    } finally {
      loadingContextRef.current.delete(key);
      setLoadingContext((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }, []);

  /**
   * Loads the full discussion tree in 1 RPC call via bridge.get_discussion,
   * with fallback to condenser_api.get_content_replies.
   */
  const fetchDiscussion = useCallback(
    async (rootAuthor: string, rootPermlink: string, force = false) => {
      if (!rootAuthor || !rootPermlink) return;
      const rootKey = makeNodeKey(rootAuthor, rootPermlink);
      if (loadingDiscussionsRef.current.has(rootKey)) return;
      if (!force && discussionNodesRef.current[rootKey]?.body) return;

      loadingDiscussionsRef.current.add(rootKey);
      setLoadingDiscussions((prev) => new Set(prev).add(rootKey));
      try {
        const raw = await callWithFallback("bridge.get_discussion", {
          author: rootAuthor,
          permlink: rootPermlink,
        }).catch(() => null);

        if (raw && typeof raw === "object") {
          const normalized = normalizeDiscussionResponse(raw);
          const filteredEntries: Record<string, SteemPost> = {};
          Object.entries(normalized).forEach(([k, node]) => {
            if (k === rootKey || filterRepliesByConfig([node], config, mutedUsers).length > 0) {
              filteredEntries[k] = node;
            }
          });
          setDiscussionNodes((prev) => ({ ...prev, ...filteredEntries }));
          setParentContext((prev) => ({ ...prev, ...filteredEntries }));
          setFailedContextKeys((prev) => {
            if (!prev.has(rootKey)) return prev;
            const next = new Set(prev);
            next.delete(rootKey);
            return next;
          });
          return;
        }

        // Fallback to condenser_api.get_content + get_content_replies
        const [rootPost, directReplies] = await Promise.all([
          callWithFallback("condenser_api.get_content", [rootAuthor, rootPermlink]).catch(() => null),
          callWithFallback("condenser_api.get_content_replies", [rootAuthor, rootPermlink]).catch(() => []),
        ]);
        const updates: Record<string, SteemPost> = {};
        if (rootPost?.author && rootPost?.permlink) {
          updates[rootKey] = rootPost;
        }
        const safeReplies = stripDuplicateRootFromReplies(
          rootAuthor,
          rootPermlink,
          filterRepliesByConfig(Array.isArray(directReplies) ? directReplies : [], config, mutedUsers),
        );
        safeReplies.forEach((r) => {
          updates[makeNodeKey(r.author, r.permlink)] = r;
        });
        if (Object.keys(updates).length > 0) {
          setDiscussionNodes((prev) => ({ ...prev, ...updates }));
          setParentContext((prev) => ({ ...prev, ...updates }));
        } else {
          setFailedContextKeys((prev) => new Set(prev).add(rootKey));
        }
      } catch (err) {
        console.error("Failed to fetch discussion:", err);
        setFailedContextKeys((prev) => new Set(prev).add(rootKey));
      } finally {
        loadingDiscussionsRef.current.delete(rootKey);
        setLoadingDiscussions((prev) => {
          const next = new Set(prev);
          next.delete(rootKey);
          return next;
        });
      }
    },
    [config, mutedUsers],
  );

  /**
   * Fetches ONLY child replies of a given comment/post (never duplicates the root node inside its children).
   */
  const fetchThread = useCallback(
    async (author: string, permlink: string) => {
      if (!author || !permlink) return;
      setLoadingThreads((prev) => new Set(prev).add(permlink));
      try {
        const replies: SteemPost[] = await callWithFallback(
          "condenser_api.get_content_replies",
          [author, permlink],
        ).catch(() => []);

        const filteredReplies = stripDuplicateRootFromReplies(
          author,
          permlink,
          filterRepliesByConfig(Array.isArray(replies) ? replies : [], config, mutedUsers),
        );

        setThreads((prev) => ({ ...prev, [permlink]: filteredReplies }));
        if (filteredReplies.length > 0) {
          const updates: Record<string, SteemPost> = {};
          filteredReplies.forEach((r) => {
            updates[makeNodeKey(r.author, r.permlink)] = r;
          });
          setDiscussionNodes((prev) => ({ ...prev, ...updates }));
          setParentContext((prev) => ({ ...prev, ...updates }));
        }
      } catch (err) {
        console.error("Failed to fetch thread:", err);
      } finally {
        setLoadingThreads((prev) => {
          const next = new Set(prev);
          next.delete(permlink);
          return next;
        });
      }
    },
    [config, mutedUsers],
  );

  const openContextModal = useCallback((post: SteemPost) => {
    setContextModalTarget(post);
  }, []);

  const closeContextModal = useCallback(() => {
    setContextModalTarget(null);
  }, []);

  const jumpToFeedComment = useCallback(
    async (target: {
      author: string;
      permlink: string;
      commentAuthor?: string;
      commentPermlink?: string;
    }) => {
      setShowInbox(false);
      if (onJumpToFeedPost) {
        await onJumpToFeedPost(target);
      }
      const targetId = target.commentPermlink || target.permlink;
      const highlight = () => {
        const el =
          document.getElementById(`comment-${targetId}`) ||
          document.getElementById(`actions-${target.permlink}`);
        if (el) {
          const { performanceMode, lowGpuMode } = usePerformanceStore.getState();
          el.scrollIntoView({
            behavior: performanceMode || lowGpuMode ? "auto" : "smooth",
            block: "center",
          });
          el.classList.add("ring-2", "ring-cyan-500", "bg-cyan-500/10");
          setTimeout(() => {
            el.classList.remove("ring-2", "ring-cyan-500", "bg-cyan-500/10");
          }, 2600);
          return true;
        }
        return false;
      };

      setTimeout(() => {
        if (!highlight()) {
          setTimeout(highlight, 900);
        }
      }, 350);
    },
    [onJumpToFeedPost, setShowInbox],
  );

  useEffect(() => {
    if (currentUser && !hasAutoFetchedInbox && config.autoShowInbox) {
      fetchInbox().then((hasReplies) => {
        if (hasReplies) setShowInbox(true);
      });
      setHasAutoFetchedInbox(true);
    } else if (!currentUser) {
      setHasAutoFetchedInbox(false);
      setInbox([]);
    }
  }, [currentUser, hasAutoFetchedInbox, config.autoShowInbox]);

  // Fixed: depend only on showInbox, inbox, hiddenReplies (read maps via refs to prevent cyclic loop)
  useEffect(() => {
    if (showInbox && inbox.length > 0) {
      const keysToFetch = inbox
        .filter((r) => !hiddenReplies.has(r.permlink))
        .map((r) => makeNodeKey(r.parent_author, r.parent_permlink))
        .filter((value, index, self) => self.indexOf(value) === index)
        .slice(0, 15);

      keysToFetch.forEach((key) => {
        const [p_author, p_permlink] = key.split("/");
        if (
          p_author &&
          p_permlink &&
          !parentContextRef.current[key] &&
          !loadingContextRef.current.has(key) &&
          !failedContextRef.current.has(key)
        ) {
          fetchParentContext(p_author, p_permlink);
        }
      });
    }
  }, [showInbox, inbox, hiddenReplies, fetchParentContext]);

  useEffect(() => {
    if (showInbox && rawInboxData && rawInboxData.length > 0) {
      fetchInbox({ forceNetwork: true, silent: true });
    }
  }, [rawInboxData, showInbox]);

  useEffect(() => {
    if (!targetReaderPost) return;
    if (targetReaderPost.mode === "feed") {
      jumpToFeedComment({
        author: targetReaderPost.rootAuthor || targetReaderPost.author,
        permlink: targetReaderPost.rootPermlink || targetReaderPost.permlink,
        commentAuthor: targetReaderPost.commentAuthor,
        commentPermlink: targetReaderPost.commentPermlink,
      });
      return;
    }

    if (targetReaderPost.commentPermlink || targetReaderPost.permlink) {
      setShowInbox(true);
      fetchInbox({ forceNetwork: true }).then(() => {
        setTimeout(() => {
          const targetId = targetReaderPost.commentPermlink || targetReaderPost.permlink;
          const el = document.getElementById(`inbox-item-${targetId}`);
          if (el) {
            const { performanceMode, lowGpuMode } = usePerformanceStore.getState();
            el.scrollIntoView({
              behavior: performanceMode || lowGpuMode ? "auto" : "smooth",
              block: "center",
            });
            el.classList.add("ring-2", "ring-cyan-500", "bg-cyan-500/10");
            setTimeout(() => {
              el.classList.remove("ring-2", "ring-cyan-500", "bg-cyan-500/10");
            }, 2000);
          }
        }, 500);
      });
    }
  }, [targetReaderPost, jumpToFeedComment]);

  return {
    showInbox,
    setShowInbox,
    inbox,
    setInbox,
    hiddenReplies,
    setHiddenReplies,
    inboxLimit,
    loadingInbox,
    isRefreshingInbox,
    parentContext,
    discussionNodes,
    childrenByParent,
    loadingDiscussions,
    loadingContext,
    failedContextKeys,
    fetchParentContext,
    fetchDiscussion,
    expandedInboxThreads,
    setExpandedInboxThreads,
    threads,
    loadingThreads,
    fetchThread,
    contextModalTarget,
    openContextModal,
    closeContextModal,
    jumpToFeedComment,
    editingReply,
    setEditingReply,
    showMyReplies,
    setShowMyReplies,
    replyingTo,
    setReplyingTo,
    floatingCommentBody,
    setFloatingCommentBody,
    unreadRepliesCount,
    fetchInbox,
  };
}
