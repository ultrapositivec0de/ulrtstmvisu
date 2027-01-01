import { useCallback } from 'react';
import { useEditorStore } from '../../../store';
import { getMarked } from '../../../utils/markdownParser';

interface CursorInsertionConfig {
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  savedVisualRangeRef: React.MutableRefObject<Range | null>;
  editorMode: 'visual' | 'markdown' | 'reading';
  restoreVisualSelection: (shouldExpandWord?: boolean) => void;
  focusVisualEditorEnd: () => void;
  updateContentFromWysiwyg: (forceImmediate?: boolean) => void;
  scrollCaretIntoView?: (block?: ScrollLogicalPosition) => void;
  recordBeforeMutation?: (immediate?: boolean) => void;
}

export function useCursorInsertionActions({
  editorRef,
  wysiwygRef,
  savedVisualRangeRef,
  editorMode,
  restoreVisualSelection,
  focusVisualEditorEnd,
  updateContentFromWysiwyg,
  scrollCaretIntoView,
  recordBeforeMutation,
}: CursorInsertionConfig) {
  const insertHtmlAtCursor = useCallback((html: string) => {
    if (!wysiwygRef.current) return;
    recordBeforeMutation?.(true);
    if (savedVisualRangeRef.current && wysiwygRef.current.contains(savedVisualRangeRef.current.commonAncestorContainer)) {
      restoreVisualSelection(false);
    } else {
      focusVisualEditorEnd();
    }
    let insertedInSelection = false;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (wysiwygRef.current.contains(range.commonAncestorContainer)) {
        range.deleteContents();
        const el = document.createElement('div');
        el.innerHTML = html;
        const frag = document.createDocumentFragment();
        let node: Node | null;
        let lastNode: Node | null = null;
        while ((node = el.firstChild)) {
          lastNode = frag.appendChild(node);
        }
        let cursorNode: Node | null = null;
        let cursorOffset = 0;
        const findEmptyInline = (root: Node): HTMLElement | null => {
          if (root.nodeType === Node.ELEMENT_NODE) {
            const elem = root as HTMLElement;
            const inlineTags = ['b', 'strong', 'i', 'em', 'sub', 'sup', 'strike', 'span', 'code'];
            if (inlineTags.includes(elem.tagName.toLowerCase())) {
              if (elem.innerHTML === '' || elem.innerHTML === '\u200B') {
                return elem;
              }
            }
          }
          if (root.nodeType === Node.ELEMENT_NODE || root.nodeType === Node.DOCUMENT_FRAGMENT_NODE) {
            for (let i = 0; i < root.childNodes.length; i++) {
              const found = findEmptyInline(root.childNodes[i]);
              if (found) return found;
            }
          }
          return null;
        };
        const emptyEl = findEmptyInline(frag);
        if (emptyEl) {
          const zwsp = document.createTextNode('\u200B');
          emptyEl.appendChild(zwsp);
          cursorNode = zwsp;
          cursorOffset = 1;
        }
        range.insertNode(frag);
        if (cursorNode) {
          range.setStart(cursorNode, cursorOffset);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          savedVisualRangeRef.current = range.cloneRange();
        } else if (lastNode) {
          if (lastNode.nodeType === Node.ELEMENT_NODE && lastNode.parentNode) {
            const zwsp = document.createTextNode('\u200B');
            lastNode.parentNode.insertBefore(zwsp, lastNode.nextSibling);
            range.setStart(zwsp, 1);
            cursorNode = zwsp;
          } else {
            range.setStartAfter(lastNode);
          }
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          savedVisualRangeRef.current = range.cloneRange();
        }
        insertedInSelection = true;
        if (wysiwygRef.current) {
          wysiwygRef.current.focus({ preventScroll: true });
          const targetNode = cursorNode || lastNode;
          if (targetNode) {
            const targetEl = targetNode.nodeType === Node.TEXT_NODE ? targetNode.parentElement : targetNode as HTMLElement;
            if (targetEl && targetEl !== wysiwygRef.current) {
              const doScroll = () => {
                if (scrollCaretIntoView) {
                  scrollCaretIntoView('nearest');
                } else {
                  targetEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
              };

              doScroll();
              const images = wysiwygRef.current.querySelectorAll('img');
              images.forEach(img => {
                if (!img.complete) {
                  img.addEventListener('load', () => {
                    if (wysiwygRef.current && wysiwygRef.current.contains(targetEl)) {
                      doScroll();
                    }
                  }, { once: true });
                }
              });
              setTimeout(() => {
                if (wysiwygRef.current && wysiwygRef.current.contains(targetEl)) {
                  doScroll();
                  wysiwygRef.current.focus({ preventScroll: true });
                }
              }, 100);
            }
          }
        }
      }
    }
    if (!insertedInSelection && wysiwygRef.current) {
      wysiwygRef.current.innerHTML += html;
      wysiwygRef.current.focus({ preventScroll: true });
    }
    updateContentFromWysiwyg();
  }, [restoreVisualSelection, focusVisualEditorEnd, updateContentFromWysiwyg, savedVisualRangeRef, wysiwygRef, scrollCaretIntoView]);

  const insertAtCursor = useCallback((text: string, selectionMode: 'end' | 'select' = 'end') => {
    const content = editorMode === 'markdown' ? (editorRef.current?.value ?? useEditorStore.getState().content) : useEditorStore.getState().content;
    if (editorMode === 'visual') {
      const runParse = async () => {
        const m = getMarked();
        if (m) {
          const html = await m.parse(text);
          insertHtmlAtCursor(html);
        } else {
          insertHtmlAtCursor(text);
        }
      };
      runParse();
      return;
    }

    if (!editorRef.current) return;
    recordBeforeMutation?.(true);
    const start = editorRef.current.selectionStart;
    const end = editorRef.current.selectionEnd;
    const scrollTop = editorRef.current.scrollTop;
    const scrollLeft = editorRef.current.scrollLeft;

    const newContent = content.substring(0, start) + text + content.substring(end);
    useEditorStore.getState().setContent(newContent);

    setTimeout(() => {
      if (!editorRef.current) return;
      if (selectionMode === 'select') {
        editorRef.current.focus({ preventScroll: true });
        editorRef.current.setSelectionRange(start, start + text.length);
      } else {
        editorRef.current.focus({ preventScroll: true });
        editorRef.current.setSelectionRange(start + text.length, start + text.length);
      }
      editorRef.current.scrollTop = scrollTop;
      editorRef.current.scrollLeft = scrollLeft;
    }, 0);
  }, [editorMode, editorRef, insertHtmlAtCursor, recordBeforeMutation]);

  return {
    insertHtmlAtCursor,
    insertAtCursor,
  };
}
