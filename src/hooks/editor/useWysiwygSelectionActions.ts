import { useCallback } from 'react';
import { useEditorStore } from '../../store';
import { useHistoryStore } from '../../store/historyStore';
import { htmlToMarkdown } from '../../lib/editorSync';
import { expandWordBounds } from '../../utils/formatUtils';
import { isWysiwygContentEmpty } from '../../utils/editor/wysiwygDomSerializer';
import {
  saveAutosaveMarkdown,
  saveVisualHtmlBackup,
} from '../../services/editor/editorPersistence';

export interface UseWysiwygSelectionActionsOptions {
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  editorMode: 'markdown' | 'visual' | 'reading';
  onDemandSyncEnabled: boolean;
  scrollCaretIntoView: (block?: ScrollLogicalPosition) => void;
  wysiwygLocalBackupTimeoutRef: React.MutableRefObject<any>;
  wysiwygSyncTimeoutRef: React.MutableRefObject<any>;
  setActiveFormatsRef?: React.MutableRefObject<any>;
  savedVisualRangeRef: React.MutableRefObject<Range | null>;
  lastSyncContentRef: React.MutableRefObject<string>;
  hasInitializedRef: React.MutableRefObject<boolean>;
}

export function useWysiwygSelectionActions(options: UseWysiwygSelectionActionsOptions) {
  const {
    wysiwygRef,
    editorMode,
    onDemandSyncEnabled,
    scrollCaretIntoView,
    wysiwygLocalBackupTimeoutRef,
    wysiwygSyncTimeoutRef,
    setActiveFormatsRef,
    savedVisualRangeRef,
    lastSyncContentRef,
    hasInitializedRef,
  } = options;

  const setContent = useEditorStore((state) => state.setContent);

  const saveVisualSelection = useCallback(() => {
    if (editorMode !== 'visual') return;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && wysiwygRef.current) {
      try {
        const range = sel.getRangeAt(0);
        if (wysiwygRef.current.contains(range.commonAncestorContainer)) {
          savedVisualRangeRef.current = range.cloneRange();

          if (setActiveFormatsRef?.current) {
            let curr: Node | null = range.startContainer;
            let isBold = false;
            let isItalic = false;
            let isCode = false;
            let isStrike = false;
            let isSub = false;
            let isSup = false;
            let isPhishy = false;

            while (curr && curr !== wysiwygRef.current) {
              if (curr.nodeType === Node.ELEMENT_NODE) {
                const el = curr as HTMLElement;
                const tag = el.tagName.toLowerCase();
                if (tag === 'b' || tag === 'strong') isBold = true;
                if (tag === 'i' || tag === 'em') isItalic = true;
                if (tag === 'code') isCode = true;
                if (tag === 'strike' || tag === 'del' || tag === 's') isStrike = true;
                if (tag === 'sub') isSub = true;
                if (tag === 'sup') isSup = true;
                if (el.classList.contains('phishy')) isPhishy = true;

                const fw = el.style?.fontWeight || '';
                if (fw === 'bold' || fw === 'bolder' || parseInt(fw, 10) >= 600) isBold = true;
                const fs = el.style?.fontStyle || '';
                if (fs === 'italic' || fs === 'oblique') isItalic = true;
                const td = el.style?.textDecoration || '';
                if (td.includes('line-through')) isStrike = true;
              }
              curr = curr.parentNode;
            }

            let queryBold = false;
            let queryItalic = false;
            let queryStrike = false;
            let querySub = false;
            let querySup = false;
            const isWysiwygFocused =
              document.activeElement &&
              (document.activeElement === wysiwygRef.current || wysiwygRef.current.contains(document.activeElement));
            if (isWysiwygFocused && typeof document.queryCommandState === 'function') {
              try {
                queryBold = document.queryCommandState('bold');
                queryItalic = document.queryCommandState('italic');
                queryStrike = document.queryCommandState('strikeThrough');
                querySub = document.queryCommandState('subscript');
                querySup = document.queryCommandState('superscript');
              } catch (err) {
                console.warn('queryCommandState failed:', err);
              }
            }

            const newFormats = {
              bold: isBold || (isWysiwygFocused ? queryBold : false),
              italic: isItalic || (isWysiwygFocused ? queryItalic : false),
              code: isCode,
              strikethrough: isStrike || (isWysiwygFocused ? queryStrike : false),
              sub: isSub || (isWysiwygFocused ? querySub : false),
              sup: isSup || (isWysiwygFocused ? querySup : false),
              phishy: isPhishy,
            };

            setActiveFormatsRef.current((prev: any) => {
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
        } else if (setActiveFormatsRef?.current) {
          setActiveFormatsRef.current((prev: any) => {
            if (!prev.bold && !prev.italic && !prev.code && !prev.strikethrough && !prev.sub && !prev.sup && !prev.phishy) {
              return prev;
            }
            return {
              bold: false,
              italic: false,
              code: false,
              strikethrough: false,
              sub: false,
              sup: false,
              phishy: false,
            };
          });
        }
      } catch (e) {
        console.warn('saveVisualSelection error:', e);
      }
    }
  }, [editorMode, savedVisualRangeRef, wysiwygRef, setActiveFormatsRef]);

  const restoreVisualSelection = useCallback(
    (shouldExpandWord = false) => {
      if (savedVisualRangeRef.current && wysiwygRef.current) {
        try {
          const range = savedVisualRangeRef.current.cloneRange();

          if (shouldExpandWord && range.collapsed) {
            const node = range.startContainer;
            const offset = range.startOffset;

            if (node && node.nodeType === Node.TEXT_NODE) {
              const textValue = node.nodeValue || '';
              const { start, end } = expandWordBounds(textValue, offset);

              if (start < end) {
                range.setStart(node, start);
                range.setEnd(node, end);
                savedVisualRangeRef.current = range.cloneRange();
              }
            }
          }

          const sel = window.getSelection();
          if (sel) {
            if (document.activeElement !== wysiwygRef.current) {
              wysiwygRef.current.focus({ preventScroll: true });
            }
            sel.removeAllRanges();
            sel.addRange(range);

            const startNode = range.startContainer;
            if (startNode) {
              scrollCaretIntoView('nearest');

              const images = wysiwygRef.current.querySelectorAll('img');
              images.forEach((img) => {
                if (!img.complete) {
                  img.addEventListener('load', () => scrollCaretIntoView('nearest'), { once: true });
                }
              });

              setTimeout(() => scrollCaretIntoView('nearest'), 100);
              setTimeout(() => scrollCaretIntoView('nearest'), 300);
            }
          }
        } catch (e) {
          console.warn('Could not restore selection:', e);
        }
      }
    },
    [savedVisualRangeRef, scrollCaretIntoView, wysiwygRef]
  );

  const focusVisualEditorEnd = useCallback(() => {
    if (wysiwygRef.current) {
      wysiwygRef.current.focus({ preventScroll: true });
      const sel = window.getSelection();
      if (sel) {
        try {
          const range = document.createRange();
          range.selectNodeContents(wysiwygRef.current);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
          savedVisualRangeRef.current = range.cloneRange();
        } catch (e) {
          console.warn('Could not focus end of visual editor:', e);
        }
      }
    }
  }, [savedVisualRangeRef, wysiwygRef]);

  const updateWysiwygEmptyStatus = useCallback(
    (targetEl?: HTMLElement | null) => {
      const el = targetEl || wysiwygRef.current;
      if (!el) return;
      const empty = isWysiwygContentEmpty(el);
      if (empty) {
        if (el.getAttribute('data-is-empty') !== 'true') {
          el.setAttribute('data-is-empty', 'true');
        }
      } else {
        if (el.hasAttribute('data-is-empty')) {
          el.removeAttribute('data-is-empty');
        }
      }
    },
    [wysiwygRef]
  );

  const updateContentFromWysiwyg = useCallback(
    (forceImmediate = false) => {
      if (!wysiwygRef.current || !hasInitializedRef.current) return;
      updateWysiwygEmptyStatus(wysiwygRef.current);

      const storeContent = useEditorStore.getState().content;
      if (isWysiwygContentEmpty(wysiwygRef.current) && storeContent.trim() !== '' && !forceImmediate) {
        console.warn('Prevented accidental store wipe: Editor is empty but store has content.');
        return;
      }

      if (wysiwygLocalBackupTimeoutRef.current) clearTimeout(wysiwygLocalBackupTimeoutRef.current);
      if (wysiwygSyncTimeoutRef.current) clearTimeout(wysiwygSyncTimeoutRef.current);

      const doSync = () => {
        if (!wysiwygRef.current) return;
        const currentHtml = wysiwygRef.current.innerHTML;
        const md = htmlToMarkdown(currentHtml);
        const currentContent = useEditorStore.getState().content;
        if (md !== currentContent) {
          const storeState = useEditorStore.getState();
          useHistoryStore.getState().pushTypingPreEdit({
            content: currentContent,
            cursorStart: storeState.selectionStart ?? undefined,
            cursorEnd: storeState.selectionEnd ?? undefined,
            mode: 'visual',
          });
          lastSyncContentRef.current = md;
          setContent(md);
          saveAutosaveMarkdown(md);
          saveVisualSelection();
        }
      };

      if (forceImmediate) {
        doSync();
      } else if (onDemandSyncEnabled) {
        wysiwygLocalBackupTimeoutRef.current = setTimeout(() => {
          if (!wysiwygRef.current) return;
          saveVisualHtmlBackup(wysiwygRef.current.innerHTML);
        }, 2500) as any;

        wysiwygSyncTimeoutRef.current = setTimeout(doSync, 4000) as any;
      } else {
        wysiwygSyncTimeoutRef.current = setTimeout(doSync, 300) as any;
      }
    },
    [
      hasInitializedRef,
      lastSyncContentRef,
      onDemandSyncEnabled,
      saveVisualSelection,
      setContent,
      updateWysiwygEmptyStatus,
      wysiwygLocalBackupTimeoutRef,
      wysiwygRef,
      wysiwygSyncTimeoutRef,
    ]
  );

  const syncWysiwygToContentIfVisual = useCallback(() => {
    if (editorMode === 'visual' && wysiwygRef.current && hasInitializedRef.current) {
      const html = wysiwygRef.current.innerHTML;
      const storeContent = useEditorStore.getState().content;

      if (isWysiwygContentEmpty(wysiwygRef.current) && storeContent.trim() !== '') {
        console.warn('Prevented accidental store wipe during mode switch.');
        return storeContent;
      }

      const md = htmlToMarkdown(html);
      if (md !== storeContent) {
        const storeState = useEditorStore.getState();
        useHistoryStore.getState().pushTypingPreEdit({
          content: storeContent,
          cursorStart: storeState.selectionStart ?? undefined,
          cursorEnd: storeState.selectionEnd ?? undefined,
          mode: 'visual',
        });
        lastSyncContentRef.current = md;
        setContent(md);
        saveAutosaveMarkdown(md);
        return md;
      }
    }
    return useEditorStore.getState().content;
  }, [editorMode, hasInitializedRef, lastSyncContentRef, setContent, wysiwygRef]);

  const getVisualSelectionHtml = useCallback(() => {
    if (savedVisualRangeRef.current && wysiwygRef.current) {
      try {
        const range = savedVisualRangeRef.current;
        if (wysiwygRef.current.contains(range.commonAncestorContainer)) {
          const clonedSelection = range.cloneContents();
          const div = document.createElement('div');
          div.appendChild(clonedSelection);
          return div.innerHTML;
        }
      } catch (e) {
        console.warn('Could not extract visual selection:', e);
      }
    }
    return '';
  }, [savedVisualRangeRef, wysiwygRef]);

  return {
    saveVisualSelection,
    restoreVisualSelection,
    focusVisualEditorEnd,
    updateWysiwygEmptyStatus,
    updateContentFromWysiwyg,
    syncWysiwygToContentIfVisual,
    getVisualSelectionHtml,
  };
}
