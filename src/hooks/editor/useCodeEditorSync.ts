import React, { useCallback, useEffect, useRef } from 'react';
import { useEditorStore, getRowColFromOffset } from '../../store';
import { calculateVisibleEditorHeight, getExactCaretYInTextarea } from '../../lib/viewportLayout';

interface UseCodeEditorSyncOptions {
  ref: React.ForwardedRef<HTMLTextAreaElement>;
  onDemandSyncEnabled?: boolean;
  widgetPos?: string;
  isKeyboardOpen?: boolean;
  keyboardOffset?: number | null;
  toolbarIconSize?: number;
}

export function useCodeEditorSync({
  ref,
  onDemandSyncEnabled,
  widgetPos,
  isKeyboardOpen,
  keyboardOffset,
  toolbarIconSize,
}: UseCodeEditorSyncOptions) {
  const initialState = useEditorStore.getState();
  const initialContentRef = useRef(initialState.content);

  const syncContentTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncCursorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const caretRafRef = useRef<number | null>(null);
  const caretThrottleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCaretCheckTimeRef = useRef<number>(0);
  const lastPasteTimeRef = useRef<number>(0);

  const latestContentRef = useRef(initialState.content);
  const latestSelectionStartRef = useRef(initialState.selectionStart);
  const latestSelectionEndRef = useRef(initialState.selectionEnd);

  const localRef = useRef<HTMLTextAreaElement | null>(null);
  const hydratedElementRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const unsubscribe = useEditorStore.subscribe((state, prevState) => {
      if (state.content !== prevState.content) {
        if (localRef.current && localRef.current.value !== state.content) {
          const prevStart = localRef.current.selectionStart;
          const prevEnd = localRef.current.selectionEnd;
          localRef.current.value = state.content;
          const targetStart = typeof state.selectionStart === 'number' ? state.selectionStart : prevStart;
          const targetEnd = typeof state.selectionEnd === 'number' ? state.selectionEnd : prevEnd;
          if (targetStart !== null && targetEnd !== null && targetStart !== undefined && targetEnd !== undefined) {
            const safeStart = Math.min(Math.max(0, targetStart), state.content.length);
            const safeEnd = Math.min(Math.max(0, targetEnd), state.content.length);
            try {
              localRef.current.setSelectionRange(safeStart, safeEnd);
            } catch {
              // ignore
            }
          }
        }
        latestContentRef.current = state.content;
      }

      if (state.selectionStart !== prevState.selectionStart || state.selectionEnd !== prevState.selectionEnd) {
        latestSelectionStartRef.current = state.selectionStart;
        latestSelectionEndRef.current = state.selectionEnd;

        if (
          localRef.current &&
          document.activeElement !== localRef.current &&
          state.selectionStart !== null &&
          state.selectionEnd !== null &&
          state.selectionStart !== undefined &&
          state.selectionEnd !== undefined
        ) {
          if (
            localRef.current.selectionStart !== state.selectionStart ||
            localRef.current.selectionEnd !== state.selectionEnd
          ) {
            localRef.current.setSelectionRange(state.selectionStart, state.selectionEnd);
          }
        }
      }
    });
    return unsubscribe;
  }, []);

  const handleRef = useCallback((el: HTMLTextAreaElement | null) => {
    localRef.current = el;
    if (el) {
      if (hydratedElementRef.current !== el) {
        hydratedElementRef.current = el;
        const storeState = useEditorStore.getState();
        if (el.value !== storeState.content) {
          el.value = storeState.content;
        }
        latestContentRef.current = el.value;
        let sStart = storeState.selectionStart;
        let sEnd = storeState.selectionEnd;
        if (typeof sStart !== 'number' || typeof sEnd !== 'number') {
          try {
            const saved = localStorage.getItem('steem_editor_cursor');
            if (saved) {
              const parsed = JSON.parse(saved);
              if (parsed && typeof parsed.start === 'number' && typeof parsed.end === 'number') {
                sStart = parsed.start;
                sEnd = parsed.end;
              }
            }
          } catch {
            // ignore
          }
        }
        if (typeof sStart === 'number' && typeof sEnd === 'number') {
          try {
            const maxLen = el.value.length;
            el.setSelectionRange(Math.min(Math.max(0, sStart), maxLen), Math.min(Math.max(0, sEnd), maxLen));
          } catch {
            // ignore
          }
        }
      }
    } else {
      hydratedElementRef.current = null;
    }

    if (typeof ref === 'function') {
      ref(el);
    } else if (ref) {
      ref.current = el;
    }
  }, [ref]);

  const flushChanges = useCallback((target: HTMLTextAreaElement) => {
    if (syncContentTimeoutRef.current) {
      clearTimeout(syncContentTimeoutRef.current);
      syncContentTimeoutRef.current = null;
    }
    if (syncCursorTimeoutRef.current) {
      clearTimeout(syncCursorTimeoutRef.current);
      syncCursorTimeoutRef.current = null;
    }
    const val = target.value;
    const start = target.selectionStart;
    const end = target.selectionEnd;
    latestContentRef.current = val;
    latestSelectionStartRef.current = start;
    latestSelectionEndRef.current = end;
    const pos = getRowColFromOffset(val, start);

    const currentStore = useEditorStore.getState();
    if (currentStore.content !== val || currentStore.selectionStart !== start || currentStore.selectionEnd !== end) {
      useEditorStore.setState({
        content: val,
        cursor: pos,
        selectionStart: start,
        selectionEnd: end
      });
    }
  }, []);

  useEffect(() => {
    return () => {
      if (syncContentTimeoutRef.current) clearTimeout(syncContentTimeoutRef.current);
      if (syncCursorTimeoutRef.current) clearTimeout(syncCursorTimeoutRef.current);
      if (localSaveTimeoutRef.current) clearTimeout(localSaveTimeoutRef.current);
      if (caretRafRef.current !== null) cancelAnimationFrame(caretRafRef.current);
      if (caretThrottleTimerRef.current) clearTimeout(caretThrottleTimerRef.current);

      const val = latestContentRef.current;
      const start = latestSelectionStartRef.current;
      const end = latestSelectionEndRef.current;
      const pos = getRowColFromOffset(val, start ?? 0);

      const currentStore = useEditorStore.getState();
      if (currentStore.content !== val || currentStore.selectionStart !== start || currentStore.selectionEnd !== end) {
        useEditorStore.setState({
          content: val,
          cursor: pos,
          selectionStart: start,
          selectionEnd: end
        });
      }
    };
  }, []);

  const isLivePreviewEnabled = useEditorStore((s) => s.isLivePreviewEnabled);
  useEffect(() => {
    if ((!onDemandSyncEnabled || isLivePreviewEnabled) && localRef.current) {
      const val = localRef.current.value;
      if (syncContentTimeoutRef.current !== null || val !== useEditorStore.getState().content) {
        flushChanges(localRef.current);
      }
    }
  }, [onDemandSyncEnabled, isLivePreviewEnabled, flushChanges]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (localRef.current) {
        flushChanges(localRef.current);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [flushChanges]);

  const ensureCaretVisibleInView = useCallback((target: HTMLTextAreaElement) => {
    if (!target) return;
    const isMobile = window.innerWidth < 1024;
    const visibleHeight = calculateVisibleEditorHeight(target.clientHeight, {
      isMobile,
      isKeyboardOpen: !!isKeyboardOpen,
      keyboardOffset: keyboardOffset || 0,
      widgetPos: widgetPos || 'bottom',
      toolbarIconSize: toolbarIconSize || 18,
    });

    if (target.scrollHeight <= visibleHeight - 20 && target.scrollTop === 0) {
      return;
    }

    const caretY = getExactCaretYInTextarea(target, target.selectionStart);
    const caretRelativeY = caretY - target.scrollTop;

    if (caretRelativeY > visibleHeight - 20) {
      target.scrollTop = caretY - visibleHeight + 35;
    } else if (caretRelativeY < 15) {
      target.scrollTop = Math.max(0, caretY - 25);
    }
  }, [isKeyboardOpen, keyboardOffset, widgetPos, toolbarIconSize]);

  const scheduleCaretVisibilityCheck = useCallback((target: HTMLTextAreaElement, immediate = false) => {
    if (!target || (typeof document !== 'undefined' && document.hidden)) return;
    if (!immediate && Date.now() - lastPasteTimeRef.current < 350) return;
    const runCheck = () => {
      if (caretRafRef.current !== null) {
        cancelAnimationFrame(caretRafRef.current);
      }
      caretRafRef.current = requestAnimationFrame(() => {
        caretRafRef.current = null;
        if (localRef.current && !document.hidden) {
          lastCaretCheckTimeRef.current = Date.now();
          ensureCaretVisibleInView(localRef.current);
        }
      });
    };

    if (immediate) {
      if (caretThrottleTimerRef.current) {
        clearTimeout(caretThrottleTimerRef.current);
        caretThrottleTimerRef.current = null;
      }
      runCheck();
      return;
    }

    const elapsed = Date.now() - lastCaretCheckTimeRef.current;
    if (elapsed >= 180 && !caretThrottleTimerRef.current) {
      runCheck();
    } else {
      if (caretThrottleTimerRef.current) clearTimeout(caretThrottleTimerRef.current);
      caretThrottleTimerRef.current = setTimeout(() => {
        caretThrottleTimerRef.current = null;
        runCheck();
      }, 180);
    }
  }, [ensureCaretVisibleInView]);

  const syncTextChange = useCallback((target: HTMLTextAreaElement) => {
    const val = target.value;
    const start = target.selectionStart;
    const end = target.selectionEnd;
    const prevLen = latestContentRef.current.length;
    const isBulkChange = Math.abs(val.length - prevLen) > 250;
    if (isBulkChange) {
      lastPasteTimeRef.current = Date.now();
    }

    latestContentRef.current = val;
    latestSelectionStartRef.current = start;
    latestSelectionEndRef.current = end;

    const isOnDemand = onDemandSyncEnabled === true;
    const syncDelay = isOnDemand ? 2500 : (isBulkChange ? 220 : 100);
    if (syncContentTimeoutRef.current) clearTimeout(syncContentTimeoutRef.current);
    syncContentTimeoutRef.current = setTimeout(() => {
      syncContentTimeoutRef.current = null;
      if (syncCursorTimeoutRef.current) {
        clearTimeout(syncCursorTimeoutRef.current);
        syncCursorTimeoutRef.current = null;
      }
      const liveTarget = localRef.current ?? target;
      const liveVal = liveTarget.value;
      const liveStart = liveTarget.selectionStart;
      const liveEnd = liveTarget.selectionEnd;
      latestContentRef.current = liveVal;
      latestSelectionStartRef.current = liveStart;
      latestSelectionEndRef.current = liveEnd;
      const pos = getRowColFromOffset(liveVal, liveStart);
      useEditorStore.setState({
        content: liveVal,
        cursor: pos,
        selectionStart: liveStart,
        selectionEnd: liveEnd
      });
    }, syncDelay);

    const backupDelay = isOnDemand ? 2500 : 350;
    if (localSaveTimeoutRef.current) clearTimeout(localSaveTimeoutRef.current);
    localSaveTimeoutRef.current = setTimeout(() => {
      localSaveTimeoutRef.current = null;
      try {
        localStorage.setItem('steem_autosave_temp', latestContentRef.current);
        localStorage.setItem(
          'steem_editor_cursor',
          JSON.stringify({ start: latestSelectionStartRef.current, end: latestSelectionEndRef.current })
        );
        localStorage.setItem('steem_visual_html_is_stale', 'true');
      } catch (err) {
        console.warn('Failed to save content and cursor to localStorage', err);
      }
    }, backupDelay);

    scheduleCaretVisibilityCheck(target, false);
  }, [onDemandSyncEnabled, scheduleCaretVisibilityCheck]);

  const updateCursorAndSelection = useCallback((target: HTMLTextAreaElement) => {
    const start = target.selectionStart;
    const end = target.selectionEnd;

    if (latestSelectionStartRef.current === start && latestSelectionEndRef.current === end) {
      return;
    }

    latestSelectionStartRef.current = start;
    latestSelectionEndRef.current = end;

    const cursorDelay = onDemandSyncEnabled ? 450 : 100;
    if (syncCursorTimeoutRef.current) clearTimeout(syncCursorTimeoutRef.current);
    syncCursorTimeoutRef.current = setTimeout(() => {
      syncCursorTimeoutRef.current = null;
      const liveTarget = localRef.current ?? target;
      const liveVal = liveTarget.value;
      const liveStart = liveTarget.selectionStart;
      const liveEnd = liveTarget.selectionEnd;
      latestSelectionStartRef.current = liveStart;
      latestSelectionEndRef.current = liveEnd;
      const pos = getRowColFromOffset(liveVal, liveStart);
      try {
        localStorage.setItem('steem_editor_cursor', JSON.stringify({ start: liveStart, end: liveEnd }));
      } catch (err) {
        console.warn('Failed to save cursor to localStorage', err);
      }
      const currentStore = useEditorStore.getState();
      if (
        currentStore.cursor?.row !== pos.row ||
        currentStore.cursor?.col !== pos.col ||
        currentStore.selectionStart !== liveStart ||
        currentStore.selectionEnd !== liveEnd
      ) {
        useEditorStore.setState({
          cursor: pos,
          selectionStart: liveStart,
          selectionEnd: liveEnd
        });
      }
    }, cursorDelay);
  }, [onDemandSyncEnabled]);

  const markPaste = useCallback(() => {
    lastPasteTimeRef.current = Date.now();
  }, []);

  return {
    initialContentRef,
    handleRef,
    flushChanges,
    scheduleCaretVisibilityCheck,
    syncTextChange,
    updateCursorAndSelection,
    markPaste,
  };
}
