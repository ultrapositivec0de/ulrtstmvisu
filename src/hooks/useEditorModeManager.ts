import { useState, useRef, useCallback, useEffect } from 'react';
import { useEditorStore, getRowColFromOffset } from '../store';
import { useDeviceStore } from '../store/deviceStore';
import { useEditorUiStore } from '../store/editorUiStore';
import { getAllFormatRangesInLine } from '../utils/formatUtils';
import { calculateCaretScrollTop } from '../lib/viewportLayout';
import {
  clearEditorScroll,
  readEditorCursor,
  readEditorScroll,
  saveEditorCursor,
} from '../services/editor/editorPersistence';

interface UseEditorModeManagerProps {
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  isSyncingRef: React.MutableRefObject<boolean>;
  lastSyncContentRef: React.MutableRefObject<string>;
  activeView: string;
  activeMobileTab: string;
  isKeyboardOpen: boolean;
  widgetPos: 'floating' | 'bottom' | 'hidden';
  toolbarIconSize: number | 'small' | 'medium' | 'large';
  setActiveFormats: React.Dispatch<React.SetStateAction<any>>;
  saveVisualSelection: () => void;
  restoreVisualSelection: () => void;
  syncCursorMarkdownToVisual: (options?: { skipAutoScroll?: boolean; preventFocus?: boolean }) => Promise<void>;
  syncCursorVisualToMarkdown: () => { md: string } | null;
  htmlToMarkdown: (html: string) => string;
  setContent: (content: string) => void;
  onDemandSyncEnabled?: boolean;
}

export function useEditorModeManager({
  editorRef,
  wysiwygRef,
  isSyncingRef,
  lastSyncContentRef,
  activeView,
  activeMobileTab,
  isKeyboardOpen,
  widgetPos,
  toolbarIconSize,
  setActiveFormats,
  saveVisualSelection,
  restoreVisualSelection,
  syncCursorMarkdownToVisual,
  syncCursorVisualToMarkdown,
  htmlToMarkdown,
  setContent,
  onDemandSyncEnabled = false,
}: UseEditorModeManagerProps) {
  const [editorMode, setEditorMode] = useState<'visual' | 'markdown' | 'reading'>(() => {
    const saved = localStorage.getItem('steem_editor_mode') as 'visual' | 'markdown' | 'reading';
    return saved === 'visual' || saved === 'markdown' || saved === 'reading' ? saved : 'visual';
  });

  const lastEditModeRef = useRef<'visual' | 'markdown'>((() => {
    const saved = localStorage.getItem('steem_editor_mode');
    if (saved === 'visual' || saved === 'markdown') return saved;
    const savedLast = localStorage.getItem('steem_editor_last_edit_mode');
    return savedLast === 'markdown' ? 'markdown' : 'visual';
  })());

  const cursorPositionRef = useRef<{ start: number; end: number } | null>(null);
  const isTransitioningModeRef = useRef<boolean>(false);
  const modeTransitionIdRef = useRef<number>(0);
  const hasRestoredInitialCursorRef = useRef(false);
  const saveCursorTimerRef = useRef<any>(null);

  const flushCursorAnalysis = useCallback(() => {
    if (isTransitioningModeRef.current || isSyncingRef.current) return;
    const ta = editorRef.current;
    if (!ta) return;

    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    if (start === null || end === null || start === undefined || end === undefined) return;
    const pos = { start, end };
    cursorPositionRef.current = pos;
    saveEditorCursor(pos.start, pos.end);

    const text = ta.value;
    const rowColPos = getRowColFromOffset(text, start);
    const currentStore = useEditorStore.getState();
    if (
      !currentStore.cursor ||
      currentStore.cursor.row !== rowColPos.row ||
      currentStore.cursor.col !== rowColPos.col
    ) {
      currentStore.setCursor(rowColPos);
    }
    if (currentStore.selectionStart !== start || currentStore.selectionEnd !== end) {
      currentStore.setSelection(start, end);
    }

    if (editorMode === 'markdown') {
      const caretPos = start;
      const selEnd = end;

      const lineStart = text.lastIndexOf('\n', caretPos - 1) + 1;
      const lineEnd = text.indexOf('\n', caretPos);
      const actualLineEnd = lineEnd === -1 ? text.length : lineEnd;

      const currentLine = text.substring(lineStart, actualLineEnd);
      const caretInLine = caretPos - lineStart;
      const selEndInLine = Math.min(actualLineEnd, selEnd) - lineStart;

      const lastIdxBefore = (str: string) => {
        if (caretPos < str.length) return -1;
        return text.lastIndexOf(str, caretPos - str.length);
      };
      const firstIdxAfter = (str: string) => {
        const idx = text.indexOf(str, selEnd);
        return idx === -1 ? Infinity : idx;
      };

      const lastOpenPhishy = Math.max(
        lastIdxBefore('<div class="phishy">'),
        lastIdxBefore("<div class='phishy'>"),
        lastIdxBefore('<span class="phishy">'),
        lastIdxBefore("<span class='phishy'>")
      );
      const lastClosePhishy = Math.max(
        lastIdxBefore('</div>'),
        lastIdxBefore('</span>')
      );
      const nextClosePhishy = Math.min(
        firstIdxAfter('</div>'),
        firstIdxAfter('</span>')
      );
      const nextOpenPhishy = Math.min(
        firstIdxAfter('<div class="phishy">'),
        firstIdxAfter("<div class='phishy'>"),
        firstIdxAfter('<span class="phishy">'),
        firstIdxAfter("<span class='phishy'>")
      );
      const isEnclosedInPhishy =
        lastOpenPhishy !== -1 &&
        (lastClosePhishy === -1 || lastClosePhishy < lastOpenPhishy) &&
        nextClosePhishy !== Infinity &&
        (nextOpenPhishy === Infinity || nextOpenPhishy > nextClosePhishy);

      const lineRanges = getAllFormatRangesInLine(currentLine);
      const hasFormat = (key: 'bold' | 'italic' | 'code' | 'strikethrough' | 'sub' | 'sup' | 'phishy') => {
        if (caretInLine === selEndInLine) {
          return lineRanges.some((r) => r.formatKey === key && caretInLine >= r.contentStart && caretInLine <= r.contentEnd);
        }
        return lineRanges.some((r) => r.formatKey === key && caretInLine >= r.contentStart && selEndInLine <= r.contentEnd);
      };

      const newFormats = {
        bold: hasFormat('bold'),
        italic: hasFormat('italic'),
        code: hasFormat('code'),
        strikethrough: hasFormat('strikethrough'),
        sub: hasFormat('sub'),
        sup: hasFormat('sup'),
        phishy: isEnclosedInPhishy || hasFormat('phishy'),
      };

      setActiveFormats((prev: any) => {
        if (
          prev.bold === newFormats.bold &&
          prev.italic === newFormats.italic &&
          prev.code === newFormats.code &&
          prev.strikethrough === newFormats.strikethrough &&
          prev.sub === newFormats.sub &&
          prev.sup === newFormats.sup &&
          prev.phishy === newFormats.phishy
        ) {
          return prev;
        }
        return newFormats;
      });
    }
  }, [editorMode, editorRef, isSyncingRef, setActiveFormats]);

  const saveCursorPosition = useCallback((immediateOrEvent?: boolean | unknown) => {
    if (isTransitioningModeRef.current || isSyncingRef.current) return;
    if (!editorRef.current) return;

    const start = editorRef.current.selectionStart;
    const end = editorRef.current.selectionEnd;
    if (start === null || end === null || start === undefined || end === undefined) return;

    cursorPositionRef.current = { start, end };

    if (saveCursorTimerRef.current) {
      clearTimeout(saveCursorTimerRef.current);
      saveCursorTimerRef.current = null;
    }

    if (immediateOrEvent === true) {
      flushCursorAnalysis();
      return;
    }

    saveCursorTimerRef.current = setTimeout(() => {
      saveCursorTimerRef.current = null;
      flushCursorAnalysis();
    }, onDemandSyncEnabled ? 450 : 100);
  }, [editorRef, isSyncingRef, flushCursorAnalysis, onDemandSyncEnabled]);

  const numIconSize = typeof toolbarIconSize === 'number' ? toolbarIconSize : (toolbarIconSize === 'large' ? 24 : toolbarIconSize === 'small' ? 16 : 20);

  const isLikelyTouchMobile = () => {
    if (typeof window === 'undefined') return false;
    const isNarrow = window.innerWidth < 768;
    const isCoarsePointer = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return isNarrow && isCoarsePointer;
  };

  const restoreMarkdownCursorAndScroll = useCallback((retryCount = 0, forceScrollToCaret = false, forceFocus = false) => {
    if (!editorRef.current) {
      if (retryCount < 15) {
        setTimeout(() => restoreMarkdownCursorAndScroll(retryCount + 1, forceScrollToCaret, forceFocus), 30);
      }
      return;
    }

    try {
      const ta = editorRef.current;
      const textVal = useEditorStore.getState().content;
      
      // Ensure the textarea has the correct value
      if (ta.value !== textVal) {
        ta.value = textVal;
      }

      // Get saved cursor position
      let start = 0;
      let end = 0;
      if (cursorPositionRef.current) {
        start = cursorPositionRef.current.start;
        end = cursorPositionRef.current.end;
      } else {
        const parsed = readEditorCursor();
        if (parsed) {
          start = parsed.start;
          end = parsed.end;
          cursorPositionRef.current = parsed;
        }
      }

      const safeStart = Math.min(Math.max(0, start), textVal.length);
      const safeEnd = Math.min(Math.max(0, end), textVal.length);

      const shouldFocus = forceFocus || !isLikelyTouchMobile();
      isSyncingRef.current = true;
      if (shouldFocus) {
        ta.focus({ preventScroll: true });
      }
      ta.setSelectionRange(safeStart, safeEnd);

      // Sync to Zustand store
      const rowColPos = getRowColFromOffset(textVal, safeStart);
      useEditorStore.getState().setCursor(rowColPos);
      useEditorStore.getState().setSelection(safeStart, safeEnd);

      // Restore scroll position
      const scrollTop = readEditorScroll();
      if (!forceScrollToCaret && scrollTop !== null) {
        if (scrollTop >= 0) {
          ta.scrollTop = scrollTop;
          requestAnimationFrame(() => {
            if (editorRef.current === ta) {
              ta.scrollTop = scrollTop;
            }
          });
        } else {
          // Fallback to scroll calculating from caretY
          const clone = ta.cloneNode() as HTMLTextAreaElement;
          clone.style.visibility = 'hidden';
          clone.style.position = 'absolute';
          clone.style.overflow = 'hidden';
          clone.style.height = '0px';
          clone.style.width = ta.clientWidth + 'px';
          clone.style.padding = window.getComputedStyle(ta).padding;
          clone.style.paddingBottom = '0px';
          clone.style.font = window.getComputedStyle(ta).font;
          clone.style.lineHeight = window.getComputedStyle(ta).lineHeight;
          clone.style.boxSizing = 'border-box';
          clone.value = textVal.substring(0, safeStart);
          document.body.appendChild(clone);
          
          const caretY = clone.scrollHeight;
          document.body.removeChild(clone);
          const { caretAnchorMode, caretAnchorPercent } = useEditorUiStore.getState();
          const { isMobileLayout, browserBottomInset, showMobileBottomBar } = useDeviceStore.getState();
          const widgetEl = document.querySelector('.steem-widget-container') as HTMLElement | null;
          ta.scrollTop = calculateCaretScrollTop(
            caretY,
            ta.clientHeight,
            {
              isMobile: isMobileLayout || window.innerWidth < 1024,
              isKeyboardOpen,
              widgetPos,
              toolbarIconSize: numIconSize,
              actualWidgetHeight: widgetEl && widgetEl.offsetHeight > 0 ? widgetEl.offsetHeight : undefined,
              browserBottomInset,
              showMobileBottomBar,
            },
            {
              currentScrollTop: ta.scrollTop,
              mode: caretAnchorMode,
              anchorPercent: caretAnchorPercent,
            }
          );
        }
      } else {
        // Compute from caretY
        const clone = ta.cloneNode() as HTMLTextAreaElement;
        clone.style.visibility = 'hidden';
        clone.style.position = 'absolute';
        clone.style.overflow = 'hidden';
        clone.style.height = '0px';
        clone.style.width = ta.clientWidth + 'px';
        clone.style.padding = window.getComputedStyle(ta).padding;
        clone.style.paddingBottom = '0px';
        clone.style.font = window.getComputedStyle(ta).font;
        clone.style.lineHeight = window.getComputedStyle(ta).lineHeight;
        clone.style.boxSizing = 'border-box';
        clone.value = textVal.substring(0, safeStart);
        document.body.appendChild(clone);
        
        const caretY = clone.scrollHeight;
        document.body.removeChild(clone);
        const { caretAnchorMode, caretAnchorPercent } = useEditorUiStore.getState();
        const { isMobileLayout, browserBottomInset, showMobileBottomBar } = useDeviceStore.getState();
        const widgetEl = document.querySelector('.steem-widget-container') as HTMLElement | null;
        ta.scrollTop = calculateCaretScrollTop(
          caretY,
          ta.clientHeight,
          {
            isMobile: isMobileLayout || window.innerWidth < 1024,
            isKeyboardOpen,
            widgetPos,
            toolbarIconSize: numIconSize,
            actualWidgetHeight: widgetEl && widgetEl.offsetHeight > 0 ? widgetEl.offsetHeight : undefined,
            browserBottomInset,
            showMobileBottomBar,
          },
          {
            currentScrollTop: ta.scrollTop,
            mode: caretAnchorMode,
            anchorPercent: caretAnchorPercent,
          }
        );
      }

      setTimeout(() => {
        isSyncingRef.current = false;
      }, 100);
    } catch (e) {
      console.warn('restoreMarkdownCursorAndScroll failed:', e);
      isSyncingRef.current = false;
    }
  }, [editorRef, isSyncingRef, isKeyboardOpen, widgetPos, numIconSize]);

  // Automatic Cursor & Scroll Position Restoration after page reload
  useEffect(() => {
    if (hasRestoredInitialCursorRef.current) return;

    const getPos = () => {
      if (cursorPositionRef.current) return cursorPositionRef.current;
      const parsed = readEditorCursor();
      if (parsed) {
        cursorPositionRef.current = parsed;
        return parsed;
      }
      return null;
    };

    const isMobileOrTouch = typeof window !== 'undefined' && (window.innerWidth < 1024 || 'ontouchstart' in window);

    if (editorMode === 'markdown') {
      hasRestoredInitialCursorRef.current = true;
      restoreMarkdownCursorAndScroll();
    } else if (editorMode === 'visual') {
      let isCancelled = false;
      const attemptRestore = async () => {
        if (!wysiwygRef.current) {
          requestAnimationFrame(() => {
            if (!isCancelled && !hasRestoredInitialCursorRef.current) {
              attemptRestore();
            }
          });
          return;
        }

        hasRestoredInitialCursorRef.current = true;
        isSyncingRef.current = true;
        try {
          const pos = getPos();
          if (pos) {
            useEditorStore.getState().setSelection(pos.start, pos.end);
          }

          const savedScroll = readEditorScroll() ?? NaN;
          const hasSavedScroll = Number.isFinite(savedScroll) && savedScroll >= 0;

          await syncCursorMarkdownToVisual({ skipAutoScroll: hasSavedScroll, preventFocus: isMobileOrTouch });

          if (wysiwygRef.current && !isMobileOrTouch) {
            wysiwygRef.current.focus({ preventScroll: true });
          }

          if (hasSavedScroll && wysiwygRef.current) {
            const el = wysiwygRef.current;
            el.scrollTop = savedScroll;
            requestAnimationFrame(() => {
              if (!isCancelled && wysiwygRef.current === el) {
                el.scrollTop = savedScroll;
              }
            });
          }
        } finally {
          setTimeout(() => {
            isSyncingRef.current = false;
          }, 150);
        }
      };

      attemptRestore();
      return () => {
        isCancelled = true;
      };
    }
  }, [editorMode, syncCursorMarkdownToVisual, restoreMarkdownCursorAndScroll, wysiwygRef, isSyncingRef]);

  const handleSetEditorMode = useCallback((mode: 'visual' | 'markdown' | 'reading') => {
    if (editorMode === mode) return;

    const transitionId = ++modeTransitionIdRef.current;
    isTransitioningModeRef.current = true;
    hasRestoredInitialCursorRef.current = true;
    localStorage.setItem('steem_editor_mode', mode);

    // Immediately reset active formats to prevent phantom button highlighting during transition
    setActiveFormats({
      bold: false,
      italic: false,
      code: false,
      strikethrough: false,
      sub: false,
      sup: false,
      phishy: false
    });

    if (mode === 'reading') {
      if (editorMode === 'visual' || editorMode === 'markdown') {
        lastEditModeRef.current = editorMode;
        try {
          localStorage.setItem('steem_editor_last_edit_mode', editorMode);
        } catch {
          /* ignore storage error */
        }
      }
      // Sync latest content before entering reading mode
      if (editorMode === 'visual') {
        saveVisualSelection();
        isSyncingRef.current = true;
        const syncResult = syncCursorVisualToMarkdown();
        if (syncResult && syncResult.md) {
          if (syncResult.md !== useEditorStore.getState().content) {
            setContent(syncResult.md);
          }
        } else if (wysiwygRef.current) {
          const md = htmlToMarkdown(wysiwygRef.current.innerHTML);
          if (md !== useEditorStore.getState().content) {
            setContent(md);
          }
        }
      } else if (editorMode === 'markdown') {
        saveCursorPosition();
        if (editorRef.current && editorRef.current.value !== useEditorStore.getState().content) {
          setContent(editorRef.current.value);
        }
      }
      setEditorMode('reading');
      setTimeout(() => {
        isTransitioningModeRef.current = false;
        isSyncingRef.current = false;
      }, 100);
      return;
    }

    lastEditModeRef.current = mode;
    try {
      localStorage.setItem('steem_editor_last_edit_mode', mode);
    } catch {
      /* ignore storage error */
    }

    if (mode === 'visual') {
      let start = 0;
      let end = 0;
      let val = useEditorStore.getState().content;

      if (editorMode === 'markdown' && editorRef.current) {
        val = editorRef.current.value;
        start = editorRef.current.selectionStart ?? 0;
        end = editorRef.current.selectionEnd ?? start;
      } else if (cursorPositionRef.current) {
        start = cursorPositionRef.current.start;
        end = cursorPositionRef.current.end;
      }

      const pos = getRowColFromOffset(val, start);
      const cursorObj = { start, end };
      cursorPositionRef.current = cursorObj;
      saveEditorCursor(cursorObj.start, cursorObj.end);

      useEditorStore.setState({
        content: val,
        cursor: pos,
        selectionStart: start,
        selectionEnd: end
      });

      saveCursorPosition();

      // Update lastSyncContentRef so background useEffect won't trigger another innerHTML wipe
      lastSyncContentRef.current = val;
      setEditorMode('visual');
      isSyncingRef.current = true;

      // Hydrate immediately on the next animation frame once WysiwygCanvas mounts
      const hydrateVisual = (attempt = 0) => {
        if (transitionId !== modeTransitionIdRef.current) return;
        if (!wysiwygRef.current) {
          if (attempt < 5) {
            requestAnimationFrame(() => hydrateVisual(attempt + 1));
          } else {
            isTransitioningModeRef.current = false;
            isSyncingRef.current = false;
          }
          return;
        }
        (async () => {
          try {
            await syncCursorMarkdownToVisual();
            if (transitionId !== modeTransitionIdRef.current) return;
            if (wysiwygRef.current) {
              wysiwygRef.current.focus({ preventScroll: true });
              saveVisualSelection();
            }
          } finally {
            if (transitionId === modeTransitionIdRef.current) {
              setTimeout(() => {
                if (transitionId === modeTransitionIdRef.current) {
                  isTransitioningModeRef.current = false;
                  isSyncingRef.current = false;
                }
              }, 300);
            }
          }
        })();
      };
      requestAnimationFrame(() => hydrateVisual(0));
    } else {
      if (editorMode === 'visual') {
        saveVisualSelection();
        isSyncingRef.current = true;
        const syncResult = syncCursorVisualToMarkdown();

        // Always synchronize when switching from visual to markdown code
        if (syncResult && syncResult.md) {
          if (syncResult.md !== useEditorStore.getState().content) {
            setContent(syncResult.md);
          }
        } else if (wysiwygRef.current) {
          const md = htmlToMarkdown(wysiwygRef.current.innerHTML);
          if (md !== useEditorStore.getState().content) {
            setContent(md);
          }
        }
      } else {
        isSyncingRef.current = true;
      }
      clearEditorScroll();
      setEditorMode('markdown');

      const hydrateMarkdown = (attempt = 0) => {
        if (transitionId !== modeTransitionIdRef.current) return;
        if (!editorRef.current) {
          if (attempt < 10) {
            requestAnimationFrame(() => hydrateMarkdown(attempt + 1));
          } else {
            isTransitioningModeRef.current = false;
            isSyncingRef.current = false;
          }
          return;
        }
        try {
          restoreMarkdownCursorAndScroll(0, true, true);
        } finally {
          if (transitionId === modeTransitionIdRef.current) {
            setTimeout(() => {
              if (transitionId === modeTransitionIdRef.current) {
                isTransitioningModeRef.current = false;
                isSyncingRef.current = false;
              }
            }, 250);
          }
        }
      };
      requestAnimationFrame(() => hydrateMarkdown(0));
    }
  }, [
    editorMode,
    saveCursorPosition,
    syncCursorMarkdownToVisual,
    syncCursorVisualToMarkdown,
    saveVisualSelection,
    setContent,
    restoreMarkdownCursorAndScroll,
    editorRef,
    wysiwygRef,
    isSyncingRef,
    lastSyncContentRef,
    htmlToMarkdown,
    setActiveFormats
  ]);

  // Save cursor position when unmounting or switching view
  useEffect(() => {
    return () => {
      if (saveCursorTimerRef.current) {
        clearTimeout(saveCursorTimerRef.current);
        saveCursorTimerRef.current = null;
      }
      saveCursorPosition(true);
    };
  }, [saveCursorPosition]);

  const restoreVisualSelectionLatestRef = useRef(restoreVisualSelection);
  restoreVisualSelectionLatestRef.current = restoreVisualSelection;
  const restoreMarkdownCursorLatestRef = useRef(restoreMarkdownCursorAndScroll);
  restoreMarkdownCursorLatestRef.current = restoreMarkdownCursorAndScroll;
  const saveVisualSelectionLatestRef = useRef(saveVisualSelection);
  saveVisualSelectionLatestRef.current = saveVisualSelection;
  const saveCursorPositionLatestRef = useRef(saveCursorPosition);
  saveCursorPositionLatestRef.current = saveCursorPosition;
  const prevViewStateRef = useRef({ activeView, activeMobileTab });

  useEffect(() => {
    const prev = prevViewStateRef.current;
    const viewChanged = prev.activeView !== activeView || prev.activeMobileTab !== activeMobileTab;
    prevViewStateRef.current = { activeView, activeMobileTab };

    // Only run when the user actually switches between views/tabs (e.g. Reader <-> Editor or Preview <-> Editor)
    if (!viewChanged) return;

    if (activeView === 'editor' && activeMobileTab === 'editor') {
      if (isTransitioningModeRef.current) return;
      setTimeout(() => {
        if (isTransitioningModeRef.current) return;
        // On touch phones, do not aggressively pop up the virtual keyboard just from switching tabs
        if (isLikelyTouchMobile()) {
          isSyncingRef.current = false;
          return;
        }
        if (editorMode === 'visual') {
          restoreVisualSelectionLatestRef.current();
        } else if (editorMode === 'markdown') {
          restoreMarkdownCursorLatestRef.current();
        }
        isSyncingRef.current = false;
      }, 150);
    } else {
      saveVisualSelectionLatestRef.current();
      saveCursorPositionLatestRef.current();
      isSyncingRef.current = false;
    }
  }, [
    activeView,
    activeMobileTab,
    editorMode,
    isSyncingRef
  ]);

  const handleExitReadingMode = useCallback(() => {
    handleSetEditorMode(lastEditModeRef.current);
  }, [handleSetEditorMode]);

  return {
    editorMode,
    setEditorMode,
    cursorPositionRef,
    isTransitioningModeRef,
    saveCursorPosition,
    restoreMarkdownCursorAndScroll,
    handleSetEditorMode,
    handleExitReadingMode,
  };
}
