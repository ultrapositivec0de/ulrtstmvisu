import { useCallback } from 'react';
import {
  DEFAULT_CARET_COMFORT_MARGIN_PX,
  calculateCaretScrollTop,
  calculateVisibleEditorHeight,
  getExactCaretYInTextarea,
} from '../../../lib/viewportLayout';
import { saveEditorScroll } from '../../../services/editor/editorPersistence';
import { useDeviceStore } from '../../../store/deviceStore';
import { useEditorUiStore } from '../../../store/editorUiStore';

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

function getMeasuredWidgetHeight(): number | undefined {
  if (typeof document === 'undefined') return undefined;
  const el = document.querySelector('.steem-widget-container') as HTMLElement | null;
  return el && el.offsetHeight > 0 ? el.offsetHeight : undefined;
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
    (block: ScrollLogicalPosition = 'nearest') => {
      const { caretAnchorMode, caretAnchorPercent } = useEditorUiStore.getState();
      const { browserBottomInset, showMobileBottomBar, isMobileLayout } = useDeviceStore.getState();
      const actualWidgetHeight = getMeasuredWidgetHeight();
      const reservedOpts = {
        isMobile: isMobileLayout || window.innerWidth < 1024,
        isKeyboardOpen,
        keyboardOffset,
        widgetPos,
        toolbarIconSize,
        actualWidgetHeight,
        browserBottomInset,
        showMobileBottomBar,
      };
      const comfortMargin = DEFAULT_CARET_COMFORT_MARGIN_PX;

      const textarea = editorRef?.current;
      const isTextareaActive = textarea && document.activeElement === textarea;

      if (isTextareaActive) {
        const visibleHeight = calculateVisibleEditorHeight(textarea.clientHeight, reservedOpts);
        const caretY = getExactCaretYInTextarea(textarea, textarea.selectionStart);
        const caretRelativeY = caretY - textarea.scrollTop;

        if (block === 'center') {
          const targetY = calculateCaretScrollTop(caretY, textarea.clientHeight, reservedOpts, {
            currentScrollTop: textarea.scrollTop,
            mode: caretAnchorMode,
            anchorPercent: caretAnchorPercent,
            comfortMarginPx: comfortMargin,
          });
          textarea.scrollTo({ top: Math.max(0, targetY), behavior: 'auto' });
        } else if (block === 'nearest') {
          if (caretRelativeY < comfortMargin) {
            textarea.scrollTop = Math.max(0, caretY - comfortMargin);
          } else if (caretRelativeY > visibleHeight - comfortMargin) {
            textarea.scrollTop = Math.max(0, caretY - visibleHeight + comfortMargin);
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
        const visibleHeight = calculateVisibleEditorHeight(editorRect.height, reservedOpts);

        if (block === 'center') {
          const caretDocY = editor.scrollTop + caretTop + rect.height;
          const targetY = calculateCaretScrollTop(caretDocY, editorRect.height, reservedOpts, {
            currentScrollTop: editor.scrollTop,
            mode: caretAnchorMode,
            anchorPercent: caretAnchorPercent,
            comfortMarginPx: comfortMargin,
          });
          editor.scrollTo({ top: Math.max(0, targetY), behavior: 'auto' });
        } else if (block === 'nearest') {
          if (caretTop < comfortMargin) {
            editor.scrollBy({ top: caretTop - comfortMargin, behavior: 'auto' });
          } else if (caretTop + rect.height > visibleHeight - comfortMargin) {
            editor.scrollBy({ top: caretTop + rect.height - visibleHeight + comfortMargin, behavior: 'auto' });
          }
        }
      }
    },
    [wysiwygRef, editorRef, isKeyboardOpen, keyboardOffset, widgetPos, toolbarIconSize]
  );

  const handleEditorScroll = useCallback(() => {
    if (editorRef.current) {
      saveEditorScroll(editorRef.current.scrollTop);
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
