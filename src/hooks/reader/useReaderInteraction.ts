import { useState, useRef, useLayoutEffect, useEffect, useCallback } from "react";
import { SteemPost } from "../../types";
import { useDeviceStore } from "../../store/deviceStore";
import { useReaderStore } from "../../store/readerStore";
import {
  appendQuoteToDraft,
  modifyDomSelection,
  selectElementText,
  stripQuoteFromDraft,
} from "../../utils/reader/quoteFormatting";

interface UseReaderInteractionProps {
  commentingPost: SteemPost | null;
  setCommentingPost: (post: SteemPost | null) => void;
  viewMode: "feed" | "curation" | "settings" | string;
  setSelectedForVote?: React.Dispatch<React.SetStateAction<Set<string>>>;
  setIndividualComments?: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  setCommentBody?: React.Dispatch<React.SetStateAction<string>>;
}

function isIgnoredSelectionTarget(target: HTMLElement | null): boolean {
  if (!target) return false;
  return Boolean(
    target.closest(".floating-reply-tooltip") ||
      target.closest(".inline-reply-container") ||
      target.closest(".mobile-selection-bar") ||
      target.closest(".post-actions") ||
      target.closest("button") ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "INPUT"
  );
}

function resolveSelectablePostKeyFromNode(node: Node | null): string | null {
  if (!node) return null;
  const el =
    node.nodeType === Node.TEXT_NODE
      ? node.parentElement
      : (node as HTMLElement);
  const host = el?.closest?.("[data-selectable-post-key]") as HTMLElement | null;
  return host?.dataset?.selectablePostKey ?? null;
}

export function useReaderInteraction({
  commentingPost,
  setCommentingPost,
  viewMode,
  setSelectedForVote,
  setIndividualComments,
  setCommentBody,
}: UseReaderInteractionProps) {
  const [selectedText, setSelectedText] = useState("");
  const [autoQuoteText, setAutoQuoteText] = useState("");
  const [quotePosition, setQuotePosition] = useState<{ x: number; y: number } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [floatingCommentBody, setFloatingCommentBody] = useState("");
  const [isMobileComposerOpen, setIsMobileComposerOpen] = useState(false);
  const [fragmentSelectModeFor, setFragmentSelectModeFor] = useState<string | null>(null);
  const [openedByUserTap, setOpenedByUserTap] = useState(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [tooltipOffset, setTooltipOffset] = useState({ x: 0, y: 0 });
  const activePostMapRef = useRef<Map<string, SteemPost>>(new Map());
  const lastSelectionTargetPostRef = useRef<SteemPost | null>(null);
  const selectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isMobileLayout = useDeviceStore((s) => s.isMobileLayout);
  const screenOrientation = useDeviceStore((s) => s.screenOrientation);
  const viewportWidth = useDeviceStore((s) => s.viewportWidth);
  const isMobilePortrait =
    (isMobileLayout && screenOrientation === "portrait") ||
    (viewportWidth < 768 && screenOrientation === "portrait");

  const registerSelectablePost = useCallback((post: SteemPost) => {
    const key = `${post.author}/${post.permlink}`;
    activePostMapRef.current.set(key, post);
  }, []);

  const syncInlineDraft = useCallback(
    (post: SteemPost, nextValue: string) => {
      if (commentingPost?.permlink === post.permlink && setCommentBody) {
        setCommentBody(nextValue);
      }
    },
    [commentingPost?.permlink, setCommentBody]
  );

  // Apply quote immediately into composer buffer without wiping existing inline draft
  const applyAutoQuoteToComposer = useCallback(
    (post: SteemPost, text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;

      if (viewMode === "curation" && setSelectedForVote && setIndividualComments) {
        const permlink = post.permlink;
        setSelectedForVote((prev) => new Set(prev).add(permlink));
        setIndividualComments((prev) => ({
          ...prev,
          [permlink]: appendQuoteToDraft(prev[permlink] || "", cleaned),
        }));
        setAutoQuoteText(cleaned);
        return;
      }

      const inlineExisting =
        commentingPost?.permlink === post.permlink
          ? useReaderStore.getState().commentBody || ""
          : "";

      setFloatingCommentBody((prev) => {
        const base =
          commentingPost?.permlink === post.permlink
            ? prev || inlineExisting
            : "";
        const next = appendQuoteToDraft(base, cleaned);
        syncInlineDraft(post, next);
        return next;
      });
      setAutoQuoteText(cleaned);
    },
    [commentingPost?.permlink, setIndividualComments, setSelectedForVote, syncInlineDraft, viewMode]
  );

  useLayoutEffect(() => {
    if (!isMobilePortrait && quotePosition && tooltipRef.current) {
      const rect = tooltipRef.current.getBoundingClientRect();
      const padding = 12;
      let dx = 0;
      let dy = 0;

      if (rect.left < padding) dx = padding - rect.left;
      else if (rect.right > window.innerWidth - padding) {
        dx = window.innerWidth - padding - rect.right;
      }

      if (rect.top < padding) {
        dy = padding - rect.top;
      } else if (rect.bottom > window.innerHeight - padding) {
        dy = window.innerHeight - padding - rect.bottom;
      }

      if (dx !== 0 || dy !== 0) {
        setTooltipOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      }
    } else if (!quotePosition) {
      setTooltipOffset({ x: 0, y: 0 });
    }
  }, [quotePosition, floatingCommentBody, showPreview, isMobilePortrait]);

  const handleSelectionForPost = useCallback(
    (post: SteemPost, target: HTMLElement | null, isTouch = false) => {
      if (isIgnoredSelectionTarget(target)) return;

      const selection = window.getSelection();
      const text = selection ? selection.toString().trim() : "";

      if (selection && text) {
        const range = selection.getRangeAt(0);
        const rects = range.getClientRects();
        if (rects.length === 0) return;

        const rect = rects[0];
        const x = rect.left + rect.width / 2;
        const y = rect.top;

        registerSelectablePost(post);
        lastSelectionTargetPostRef.current = post;
        setSelectedText(text);
        setTooltipOffset({ x: 0, y: 0 });
        setQuotePosition({ x, y: y - 8 });

        const isSamePost = commentingPost?.permlink === post.permlink;
        if (!isSamePost) {
          setFloatingCommentBody("");
          setAutoQuoteText("");
        }

        setCommentingPost(post);
        setOpenedByUserTap(false);

        if (!isMobilePortrait && !isTouch) {
          // Desktop: auto-quote immediately inside the floating widget
          if (viewMode !== "curation") {
            applyAutoQuoteToComposer(post, text);
          }
        }
      } else {
        if (
          !isIgnoredSelectionTarget(target) &&
          quotePosition &&
          !isMobileComposerOpen
        ) {
          setQuotePosition(null);
          setSelectedText("");
        }
      }
    },
    [
      applyAutoQuoteToComposer,
      commentingPost?.permlink,
      isMobileComposerOpen,
      isMobilePortrait,
      quotePosition,
      registerSelectablePost,
      setCommentingPost,
      viewMode,
    ]
  );

  // Listen to document selectionchange (debounced ~200ms) + touchend for mobile touch selections
  useEffect(() => {
    if (typeof document === "undefined") return;

    const processSelectionChange = () => {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : "";
      if (!sel || !text || sel.rangeCount === 0) {
        return;
      }
      const postKey = resolveSelectablePostKeyFromNode(sel.anchorNode);
      if (!postKey) return;
      const post =
        activePostMapRef.current.get(postKey) ||
        lastSelectionTargetPostRef.current;
      if (!post || `${post.author}/${post.permlink}` !== postKey) return;

      const targetEl =
        sel.anchorNode?.nodeType === Node.TEXT_NODE
          ? sel.anchorNode.parentElement
          : (sel.anchorNode as HTMLElement | null);
      if (isIgnoredSelectionTarget(targetEl)) return;

      const range = sel.getRangeAt(0);
      const rects = range.getClientRects();
      if (rects.length === 0) return;

      const rect = rects[0];
      setSelectedText(text);
      if (!isMobilePortrait) {
        setQuotePosition({ x: rect.left + rect.width / 2, y: rect.top - 8 });
      } else {
        // Keep quotePosition non-null so mobile mini-bar appears cleanly above keyboard/bottom bar
        setQuotePosition({ x: window.innerWidth / 2, y: window.innerHeight - 100 });
      }
      lastSelectionTargetPostRef.current = post;
      setCommentingPost(post);
      setOpenedByUserTap(false);
    };

    const debounced = () => {
      if (selectionTimerRef.current) clearTimeout(selectionTimerRef.current);
      selectionTimerRef.current = setTimeout(processSelectionChange, 200);
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (isIgnoredSelectionTarget(target)) return;
      debounced();
    };

    document.addEventListener("selectionchange", debounced);
    document.addEventListener("touchend", handleTouchEnd, { passive: true });
    return () => {
      if (selectionTimerRef.current) clearTimeout(selectionTimerRef.current);
      document.removeEventListener("selectionchange", debounced);
      document.removeEventListener("touchend", handleTouchEnd);
    };
  }, [isMobilePortrait, setCommentingPost]);

  const handleMouseUp = useCallback(
    (post: SteemPost, e?: React.MouseEvent | MouseEvent) => {
      registerSelectablePost(post);
      const target =
        (e?.target as HTMLElement) || (window.event?.target as HTMLElement | null);
      handleSelectionForPost(post, target, false);
    },
    [handleSelectionForPost, registerSelectablePost]
  );

  const handleQuote = useCallback(() => {
    const activePost = commentingPost || lastSelectionTargetPostRef.current;
    if (!selectedText || !activePost) return;

    setShowPreview(false);
    applyAutoQuoteToComposer(activePost, selectedText);
    setOpenedByUserTap(true);

    if (isMobilePortrait) {
      setIsMobileComposerOpen(true);
    }

    if (viewMode === "curation") {
      setTimeout(() => {
        const el = document.getElementById(
          `curation-comment-${activePost.permlink}`
        ) as HTMLTextAreaElement | null;
        if (el) {
          el.focus({ preventScroll: true });
          el.setSelectionRange(el.value.length, el.value.length);
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 120);
    } else {
      setTimeout(() => {
        const el = document.getElementById(
          "floating-reply-textarea"
        ) as HTMLTextAreaElement | null;
        if (el) {
          el.focus({ preventScroll: true });
          el.setSelectionRange(el.value.length, el.value.length);
        }
      }, 120);
    }

    window.getSelection()?.removeAllRanges();
  }, [applyAutoQuoteToComposer, commentingPost, isMobilePortrait, selectedText, viewMode]);

  const openMobileComposerWithQuote = useCallback(() => {
    const activePost = commentingPost || lastSelectionTargetPostRef.current;
    if (!activePost || !selectedText) return;
    setShowPreview(false);
    applyAutoQuoteToComposer(activePost, selectedText);
    setIsMobileComposerOpen(true);
    setOpenedByUserTap(false);
    window.getSelection()?.removeAllRanges();
  }, [applyAutoQuoteToComposer, commentingPost, selectedText]);

  const expandDomSelection = useCallback(
    (direction: "backward" | "forward", unit: "word" | "sentence" | "paragraph") => {
      const updated = modifyDomSelection(direction, unit);
      if (updated) {
        setSelectedText(updated);
      }
    },
    []
  );

  const toggleFragmentSelectMode = useCallback((post: SteemPost) => {
    registerSelectablePost(post);
    const key = `${post.author}/${post.permlink}`;
    setFragmentSelectModeFor((prev) => (prev === key ? null : key));
  }, [registerSelectablePost]);

  const selectFragmentFromElement = useCallback(
    (post: SteemPost, el: HTMLElement) => {
      const picked = selectElementText(el);
      if (!picked) return;
      registerSelectablePost(post);
      lastSelectionTargetPostRef.current = post;
      setSelectedText(picked);
      setCommentingPost(post);
      setFragmentSelectModeFor(null);
      setShowPreview(false);
      applyAutoQuoteToComposer(post, picked);
      setOpenedByUserTap(false);
      setQuotePosition({ x: window.innerWidth / 2, y: window.innerHeight - 100 });
      if (isMobilePortrait) {
        setIsMobileComposerOpen(true);
      }
      window.getSelection()?.removeAllRanges();
    },
    [applyAutoQuoteToComposer, isMobilePortrait, registerSelectablePost, setCommentingPost]
  );

  const clearAutoQuote = useCallback(() => {
    setAutoQuoteText("");
  }, []);

  const closeSelectionComposer = useCallback(() => {
    setQuotePosition(null);
    setIsMobileComposerOpen(false);
    setSelectedText("");
    setAutoQuoteText("");
    setOpenedByUserTap(false);
    setShowPreview(false);
  }, []);

  const insertFloatingText = useCallback((before: string, after: string = "") => {
    const resolvedBefore = before === ">" ? "> " : before;
    const textarea = document.getElementById("floating-reply-textarea") as HTMLTextAreaElement | null;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);
    const replacement = resolvedBefore + selected + after;

    const next = text.substring(0, start) + replacement + text.substring(end);
    setFloatingCommentBody(next);
    if (commentingPost && setCommentBody) {
      setCommentBody(next);
    }

    setTimeout(() => {
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(start + resolvedBefore.length, end + resolvedBefore.length);
    }, 50);
  }, [commentingPost, setCommentBody]);

  const insertText = useCallback((before: string, after: string = "") => {
    if (!setCommentBody) return;
    const resolvedBefore = before === ">" ? "> " : before;
    const textarea = document.getElementById("inline-comment-editor") as HTMLTextAreaElement | null;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);
    const replacement = resolvedBefore + selected + after;

    setCommentBody(text.substring(0, start) + replacement + text.substring(end));

    setTimeout(() => {
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(start + resolvedBefore.length, end + resolvedBefore.length);
    }, 50);
  }, [setCommentBody]);

  const removeAutoQuoteFromBody = useCallback(() => {
    if (!autoQuoteText) return;
    setFloatingCommentBody((prev) => {
      const cleaned = stripQuoteFromDraft(prev, autoQuoteText);
      if (commentingPost && setCommentBody) setCommentBody(cleaned);
      return cleaned;
    });
    setAutoQuoteText("");
  }, [autoQuoteText, commentingPost, setCommentBody]);

  return {
    selectedText,
    setSelectedText,
    autoQuoteText,
    setAutoQuoteText,
    clearAutoQuote,
    removeAutoQuoteFromBody,
    quotePosition,
    setQuotePosition,
    showPreview,
    setShowPreview,
    floatingCommentBody,
    setFloatingCommentBody,
    isMobilePortrait,
    isMobileComposerOpen,
    setIsMobileComposerOpen,
    openMobileComposerWithQuote,
    openedByUserTap,
    fragmentSelectModeFor,
    toggleFragmentSelectMode,
    selectFragmentFromElement,
    expandDomSelection,
    registerSelectablePost,
    closeSelectionComposer,
    tooltipRef,
    tooltipOffset,
    handleMouseUp,
    handleQuote,
    insertFloatingText,
    insertText,
  };
}
