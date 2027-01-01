import { useCallback, useEffect, useRef } from 'react';
import { useEditorStore, getRowColFromOffset } from '../../store';
import { htmlToMarkdown } from '../../lib/editorSync';
import { getNodePath, getNodeByPath } from '../../utils/domUtils';
import {
  insertMarkerIntoNode,
  findDomPositionForMarkdownOffset,
} from '../../utils/editor/wysiwygOffsetMapper';
import {
  VISUAL_CURSOR_MARKER_START,
  VISUAL_CURSOR_MARKER_END,
  isWysiwygContentEmpty,
  prepareVisualHtmlFromMarkdown,
  cleanClonedWysiwygDom,
} from '../../utils/editor/wysiwygDomSerializer';
import { saveEditorCursor } from '../../services/editor/editorPersistence';

export interface UseWysiwygCursorBridgeOptions {
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  scrollCaretIntoView: (block?: ScrollLogicalPosition) => void;
  cursorPositionRef: React.MutableRefObject<{ start: number; end: number } | null>;
  isSyncingRef: React.MutableRefObject<boolean>;
  savedVisualRangeRef: React.MutableRefObject<Range | null>;
  lastSyncContentRef: React.MutableRefObject<string>;
  hasInitializedRef: React.MutableRefObject<boolean>;
  t: (key: any) => string;
}

export function useWysiwygCursorBridge(options: UseWysiwygCursorBridgeOptions) {
  const {
    wysiwygRef,
    scrollCaretIntoView,
    cursorPositionRef,
    isSyncingRef,
    savedVisualRangeRef,
    lastSyncContentRef,
    hasInitializedRef,
    t,
  } = options;

  const syncSeqRef = useRef(0);
  const cleanupPendingScrollRef = useRef<(() => void) | null>(null);

  const cancelPendingScroll = useCallback(() => {
    if (cleanupPendingScrollRef.current) {
      cleanupPendingScrollRef.current();
      cleanupPendingScrollRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      syncSeqRef.current += 1;
      cancelPendingScroll();
    };
  }, [cancelPendingScroll]);

  const syncCursorMarkdownToVisual = useCallback(async (syncOptions?: { skipAutoScroll?: boolean; preventFocus?: boolean }) => {
    const seq = ++syncSeqRef.current;
    cancelPendingScroll();
    const skipAutoScroll = syncOptions?.skipAutoScroll === true;
    const preventFocus = syncOptions?.preventFocus === true;

    try {
      if (!wysiwygRef.current) return;

      const pos = cursorPositionRef.current;
      const storeState = useEditorStore.getState();
      const prepared = await prepareVisualHtmlFromMarkdown(
        storeState.content,
        pos,
        t('newParagraphPlaceholder')
      );
      if (!prepared || seq !== syncSeqRef.current || !wysiwygRef.current) return;

      const el = wysiwygRef.current;
      const { rawHtml, textContent } = prepared;

      isSyncingRef.current = true;
      el.innerHTML = rawHtml;
      if (isWysiwygContentEmpty(el)) {
        el.setAttribute('data-is-empty', 'true');
      } else {
        el.removeAttribute('data-is-empty');
      }
      lastSyncContentRef.current = useEditorStore.getState().content;
      hasInitializedRef.current = true;
      isSyncingRef.current = false;

      if (pos) {
        const range = document.createRange();
        let rangeSet = false;

        let foundStartNode: Node | null = null;
        let foundStartOffset = 0;
        let foundEndNode: Node | null = null;
        let foundEndOffset = 0;

        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let currentNode = walker.nextNode();
        while (currentNode) {
          const val = currentNode.nodeValue || '';
          const sIdx = val.indexOf(VISUAL_CURSOR_MARKER_START);
          const eIdx = val.indexOf(VISUAL_CURSOR_MARKER_END);

          if (sIdx !== -1 || eIdx !== -1) {
            let cleanVal = val;
            if (sIdx !== -1) {
              foundStartNode = currentNode;
              foundStartOffset = sIdx;
              cleanVal = cleanVal.replace(VISUAL_CURSOR_MARKER_START, '');
            }
            if (eIdx !== -1) {
              foundEndNode = currentNode;
              foundEndOffset = sIdx !== -1 && sIdx < eIdx ? eIdx - 1 : eIdx;
              cleanVal = cleanVal.replace(VISUAL_CURSOR_MARKER_END, '');
            }
            currentNode.nodeValue = cleanVal;
          }
          currentNode = walker.nextNode();
        }

        if (foundStartNode) {
          range.setStart(foundStartNode, foundStartOffset);
          if (foundEndNode) {
            range.setEnd(foundEndNode, foundEndOffset);
          } else {
            range.collapse(true);
          }
          rangeSet = true;
        } else {
          const startTarget = findDomPositionForMarkdownOffset(el, textContent, pos.start);
          const endTarget =
            pos.start !== pos.end ? findDomPositionForMarkdownOffset(el, textContent, pos.end) : startTarget;

          if (startTarget && endTarget) {
            range.setStart(startTarget.node, startTarget.offset);
            range.setEnd(endTarget.node, endTarget.offset);
            rangeSet = true;
          } else if (startTarget) {
            range.setStart(startTarget.node, startTarget.offset);
            range.collapse(true);
            rangeSet = true;
          }
        }

        if (rangeSet) {
          if (!preventFocus) {
            el.focus({ preventScroll: true });
          }
          const sel = window.getSelection();
          if (sel) {
            sel.removeAllRanges();
            sel.addRange(range);
            savedVisualRangeRef.current = range.cloneRange();

            useEditorStore.getState().setSelection(pos.start, pos.end);
            const rowColPos = getRowColFromOffset(useEditorStore.getState().content, pos.start);
            useEditorStore.getState().setCursor(rowColPos);

            if (!skipAutoScroll) {
              let cancelled = false;
              let rafId: number | null = null;
              const pendingImages: { img: HTMLImageElement; handler: () => void }[] = [];

              const scheduleScroll = () => {
                if (cancelled || seq !== syncSeqRef.current || rafId !== null) return;
                rafId = requestAnimationFrame(() => {
                  rafId = null;
                  if (cancelled || seq !== syncSeqRef.current || !wysiwygRef.current) return;
                  scrollCaretIntoView('center');
                });
              };

              const onUserInteract = () => {
                cancelPendingScroll();
              };

              const detachListeners = () => {
                cancelled = true;
                if (rafId !== null) {
                  cancelAnimationFrame(rafId);
                  rafId = null;
                }
                pendingImages.forEach(({ img, handler }) => {
                  img.removeEventListener('load', handler);
                });
                pendingImages.length = 0;
                el.removeEventListener('pointerdown', onUserInteract);
                el.removeEventListener('wheel', onUserInteract);
                el.removeEventListener('touchmove', onUserInteract);
                el.removeEventListener('input', onUserInteract);
              };

              cleanupPendingScrollRef.current = detachListeners;

              // Single post-layout frame scroll instead of repeated 50/150/350/600ms jumps
              scheduleScroll();

              const images = el.querySelectorAll('img');
              let hasPendingImages = false;
              images.forEach((img) => {
                if (!img.complete) {
                  hasPendingImages = true;
                  const handler = () => scheduleScroll();
                  img.addEventListener('load', handler, { once: true });
                  pendingImages.push({ img, handler });
                }
              });

              if (hasPendingImages) {
                el.addEventListener('pointerdown', onUserInteract, { once: true });
                el.addEventListener('wheel', onUserInteract, { once: true, passive: true });
                el.addEventListener('touchmove', onUserInteract, { once: true, passive: true });
                el.addEventListener('input', onUserInteract, { once: true });
              }
            }
          }
        }
      } else if (!preventFocus) {
        el.focus({ preventScroll: true });
      }
    } catch (e) {
      console.warn('syncCursorMarkdownToVisual error:', e);
    }
  }, [cancelPendingScroll, cursorPositionRef, hasInitializedRef, isSyncingRef, lastSyncContentRef, savedVisualRangeRef, scrollCaretIntoView, t, wysiwygRef]);

  const syncCursorVisualToMarkdown = useCallback(() => {
    try {
      let range: Range | null = null;
      const sel = window.getSelection();
      if (
        sel &&
        sel.rangeCount > 0 &&
        wysiwygRef.current &&
        wysiwygRef.current.contains(sel.getRangeAt(0).commonAncestorContainer)
      ) {
        range = sel.getRangeAt(0);
      } else if (
        savedVisualRangeRef.current &&
        wysiwygRef.current &&
        wysiwygRef.current.contains(savedVisualRangeRef.current.commonAncestorContainer)
      ) {
        range = savedVisualRangeRef.current;
      }

      if (range && wysiwygRef.current) {
        const clonedWysiwyg = wysiwygRef.current.cloneNode(true) as HTMLElement;

        const pathStart = getNodePath(wysiwygRef.current, range.startContainer);
        const pathEnd = getNodePath(wysiwygRef.current, range.endContainer);

        if (pathStart && pathEnd) {
          const clonedStartNode = getNodeByPath(clonedWysiwyg, pathStart);
          const clonedEndNode = getNodeByPath(clonedWysiwyg, pathEnd);

          if (clonedStartNode && clonedEndNode) {
            try {
              if (clonedStartNode === clonedEndNode && clonedStartNode.nodeType === Node.TEXT_NODE) {
                const text = clonedStartNode.nodeValue || '';
                const sOff = Math.min(Math.max(0, range.startOffset), text.length);
                const eOff = Math.min(Math.max(0, range.endOffset), text.length);
                clonedStartNode.nodeValue = text.slice(0, sOff) + '\x01' + text.slice(sOff, eOff) + '\x02' + text.slice(eOff);
              } else {
                insertMarkerIntoNode(clonedEndNode, range.endOffset, '\x02');
                insertMarkerIntoNode(clonedStartNode, range.startOffset, '\x01');
              }

              cleanClonedWysiwygDom(clonedWysiwyg);

              const htmlWithMarkers = clonedWysiwyg.innerHTML;
              const rawMd = htmlToMarkdown(htmlWithMarkers);

              const startIdx = rawMd.indexOf('\x01');
              const cleanMdAfterStart = rawMd.replace('\x01', '');
              const endIdx = cleanMdAfterStart.indexOf('\x02');

              if (startIdx !== -1 && endIdx !== -1) {
                const cleanMd = cleanMdAfterStart.replace('\x02', '');
                const pos = { start: startIdx, end: endIdx };
                cursorPositionRef.current = pos;
                saveEditorCursor(startIdx, endIdx);

                const rowColPos = getRowColFromOffset(cleanMd, startIdx);
                useEditorStore.getState().setCursor(rowColPos);
                useEditorStore.getState().setSelection(startIdx, endIdx);
                return { start: startIdx, end: endIdx, md: cleanMd };
              } else if (startIdx !== -1) {
                const cleanMd = cleanMdAfterStart;
                const pos = { start: startIdx, end: startIdx };
                cursorPositionRef.current = pos;
                saveEditorCursor(startIdx, startIdx);

                const rowColPos = getRowColFromOffset(cleanMd, startIdx);
                useEditorStore.getState().setCursor(rowColPos);
                useEditorStore.getState().setSelection(startIdx, startIdx);
                return { start: startIdx, end: startIdx, md: cleanMd };
              }
            } catch (e) {
              console.warn('Failed to apply range on cloned DOM', e);
            }
          }
        }
      }
    } catch (e) {
      console.warn('syncCursorVisualToMarkdown error:', e);
    }
    return null;
  }, [cursorPositionRef, savedVisualRangeRef, wysiwygRef]);

  return {
    syncCursorMarkdownToVisual,
    syncCursorVisualToMarkdown,
  };
}
