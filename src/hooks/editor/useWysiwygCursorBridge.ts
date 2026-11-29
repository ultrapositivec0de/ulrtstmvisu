import { useCallback } from 'react';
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
  prepareVisualHtmlFromMarkdown,
  cleanClonedWysiwygDom,
} from '../../utils/editor/wysiwygDomSerializer';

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

  const syncCursorMarkdownToVisual = useCallback(async () => {
    try {
      if (!wysiwygRef.current) return;

      const pos = cursorPositionRef.current;
      const storeState = useEditorStore.getState();
      const prepared = await prepareVisualHtmlFromMarkdown(
        storeState.content,
        pos,
        t('newParagraphPlaceholder')
      );
      if (!prepared) return;

      const { rawHtml, textContent } = prepared;

      isSyncingRef.current = true;
      wysiwygRef.current.innerHTML = rawHtml;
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

        const walker = document.createTreeWalker(wysiwygRef.current, NodeFilter.SHOW_TEXT);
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
          const startTarget = findDomPositionForMarkdownOffset(wysiwygRef.current, textContent, pos.start);
          const endTarget =
            pos.start !== pos.end ? findDomPositionForMarkdownOffset(wysiwygRef.current, textContent, pos.end) : startTarget;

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
          wysiwygRef.current.focus();
          const sel = window.getSelection();
          if (sel) {
            sel.removeAllRanges();
            sel.addRange(range);
            savedVisualRangeRef.current = range.cloneRange();

            useEditorStore.getState().setSelection(pos.start, pos.end);
            const rowColPos = getRowColFromOffset(useEditorStore.getState().content, pos.start);
            useEditorStore.getState().setCursor(rowColPos);

            wysiwygRef.current.focus({ preventScroll: true });

            scrollCaretIntoView('center');

            const images = wysiwygRef.current.querySelectorAll('img');
            images.forEach((img) => {
              if (!img.complete) {
                img.addEventListener('load', () => scrollCaretIntoView('center'), { once: true });
              }
            });

            const restoreSel = () => {
              if (wysiwygRef.current && savedVisualRangeRef.current) {
                const curSel = window.getSelection();
                if (curSel) {
                  curSel.removeAllRanges();
                  curSel.addRange(savedVisualRangeRef.current);
                }
              }
            };

            setTimeout(() => {
              restoreSel();
              scrollCaretIntoView('center');
            }, 50);
            setTimeout(() => {
              restoreSel();
              scrollCaretIntoView('center');
            }, 150);
            setTimeout(() => {
              restoreSel();
              scrollCaretIntoView('center');
            }, 350);
            setTimeout(() => scrollCaretIntoView('center'), 600);
          }
        }
      } else {
        wysiwygRef.current.focus();
      }
    } catch (e) {
      console.warn('syncCursorMarkdownToVisual error:', e);
    }
  }, [cursorPositionRef, hasInitializedRef, isSyncingRef, lastSyncContentRef, savedVisualRangeRef, scrollCaretIntoView, t, wysiwygRef]);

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
                localStorage.setItem('steem_editor_cursor', JSON.stringify(pos));

                const rowColPos = getRowColFromOffset(cleanMd, startIdx);
                useEditorStore.getState().setCursor(rowColPos);
                useEditorStore.getState().setSelection(startIdx, endIdx);
                return { start: startIdx, end: endIdx, md: cleanMd };
              } else if (startIdx !== -1) {
                const cleanMd = cleanMdAfterStart;
                const pos = { start: startIdx, end: startIdx };
                cursorPositionRef.current = pos;
                localStorage.setItem('steem_editor_cursor', JSON.stringify(pos));

                const rowColPos = getRowColFromOffset(cleanMd, startIdx);
                useEditorStore.getState().setCursor(rowColPos);
                useEditorStore.getState().setSelection(startIdx, startIdx);
                return { start: startIdx, end: endIdx, md: cleanMd };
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
