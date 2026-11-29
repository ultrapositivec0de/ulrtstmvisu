import { useCallback } from 'react';
import { calculateVisibleEditorHeight, getExactCaretYInTextarea } from '../../../lib/viewportLayout';

interface EditorScrollAndCaretSyncConfig {
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  previewPaneRef: React.RefObject<HTMLDivElement | null>;
  syncScrollEnabled: boolean;
  isKeyboardOpen: boolean;
  keyboardOffset?: number;
  widgetPos: any;
  toolbarIconSize: number;
}

export function useEditorScrollAndCaretSync({
  editorRef,
  wysiwygRef,
  previewPaneRef,
  syncScrollEnabled,
  isKeyboardOpen,
  keyboardOffset,
  widgetPos,
  toolbarIconSize,
}: EditorScrollAndCaretSyncConfig) {
  const scrollCaretIntoView = useCallback(
    (block: ScrollLogicalPosition = 'center') => {
      const textarea = editorRef?.current;
      const isTextareaActive = textarea && document.activeElement === textarea;

      if (isTextareaActive) {
        const visibleHeight = calculateVisibleEditorHeight(textarea.clientHeight, {
          isMobile: window.innerWidth < 1024,
          isKeyboardOpen,
          keyboardOffset,
          widgetPos,
          toolbarIconSize,
        });

        const caretY = getExactCaretYInTextarea(textarea, textarea.selectionStart);
        const caretRelativeY = caretY - textarea.scrollTop;

        if (block === 'center') {
          const targetY = caretY - visibleHeight / 2;
          textarea.scrollTo({ top: Math.max(0, targetY), behavior: 'auto' });
        } else if (block === 'nearest') {
          if (caretRelativeY < 15) {
            textarea.scrollTop = Math.max(0, caretY - 25);
          } else if (caretRelativeY > visibleHeight - 20) {
            textarea.scrollTop = caretY - visibleHeight + 35;
          }
        }
        return;
      }

      const editor = wysiwygRef.current;
      if (!editor) return;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const r = sel.getRangeAt(0);
      if (!editor.contains(r.commonAncestorContainer)) return;

      let rect = r.getBoundingClientRect();
      let hasValidRect = rect && (rect.width > 0 || rect.height > 0);

      if (!hasValidRect) {
        const marker = document.createElement('span');
        marker.innerHTML = '&#8203;';
        const tempRange = r.cloneRange();
        tempRange.collapse(true);
        try {
          tempRange.insertNode(marker);
          rect = marker.getBoundingClientRect();
          hasValidRect = rect && (rect.width > 0 || rect.height > 0);
        } catch {
          // ignore
        } finally {
          marker.remove();
          sel.removeAllRanges();
          sel.addRange(r);
        }
      }

      if (hasValidRect) {
        const editorRect = editor.getBoundingClientRect();
        const caretTop = rect.top - editorRect.top;
        const visibleHeight = calculateVisibleEditorHeight(editorRect.height, {
          isMobile: window.innerWidth < 1024,
          isKeyboardOpen,
          keyboardOffset,
          widgetPos,
          toolbarIconSize,
        });

        if (block === 'center') {
          const targetY = editor.scrollTop + caretTop - visibleHeight / 2 + rect.height / 2;
          editor.scrollTo({ top: Math.max(0, targetY), behavior: 'auto' });
        } else if (block === 'nearest') {
          if (caretTop < 15) {
            editor.scrollBy({ top: caretTop - 25, behavior: 'auto' });
          } else if (caretTop + rect.height > visibleHeight - 20) {
            editor.scrollBy({ top: caretTop + rect.height - visibleHeight + 35, behavior: 'auto' });
          }
        }
      }
    },
    [wysiwygRef, editorRef, isKeyboardOpen, keyboardOffset, widgetPos, toolbarIconSize]
  );

  const handleEditorScroll = useCallback(() => {
    if (editorRef.current) {
      localStorage.setItem('steem_editor_scroll', String(editorRef.current.scrollTop));
    }
    if (!syncScrollEnabled) return;
    const editor = editorRef.current;
    const preview = previewPaneRef.current;
    if (editor && preview) {
      const percentage = editor.scrollTop / (editor.scrollHeight - editor.clientHeight || 1);
      preview.scrollTop = percentage * (preview.scrollHeight - preview.clientHeight);
    }
  }, [editorRef, previewPaneRef, syncScrollEnabled]);

  return {
    scrollCaretIntoView,
    handleEditorScroll,
  };
}
