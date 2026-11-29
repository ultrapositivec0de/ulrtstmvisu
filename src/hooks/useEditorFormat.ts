import { useCallback } from 'react';
import { useEditorStore } from '../store';
import { useCursorInsertionActions } from './editor/formatting/useCursorInsertionActions';
import { useMarkdownFormatActions } from './editor/formatting/useMarkdownFormatActions';
import { useWysiwygFormatActions } from './editor/formatting/useWysiwygFormatActions';
import { useWysiwygListToggle } from './editor/formatting/useWysiwygListToggle';
import { useLineLinkAndIndentActions } from './editor/formatting/useLineLinkAndIndentActions';

export interface EditorFormatConfig {
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  savedVisualRangeRef: React.MutableRefObject<Range | null>;
  focusVisualEditorEnd: () => void;
  saveCursorPosition: () => void;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  editorMode: 'visual' | 'markdown' | 'reading';
  getSelectionOrWord: () => { text: string; s: number; e: number };
  getVisualSelectionHtml: () => string | null;
  restoreVisualSelection: (shouldExpandWord?: boolean) => void;
  updateContentFromWysiwyg: (forceImmediate?: boolean) => void;
  promptDialog: (message: string, defaultValue?: string, title?: string, inputType?: 'text' | 'password') => Promise<string | null>;
  t: (key: any) => string;
  scrollCaretIntoView?: (block?: ScrollLogicalPosition) => void;
}

export function useEditorFormat(config: EditorFormatConfig) {
  const {
    editorRef,
    wysiwygRef,
    editorMode,
    getSelectionOrWord,
    getVisualSelectionHtml,
    restoreVisualSelection,
    updateContentFromWysiwyg,
    promptDialog,
    t,
    savedVisualRangeRef,
    focusVisualEditorEnd,
    saveCursorPosition,
    scrollCaretIntoView,
  } = config;

  const activeFormats = useEditorStore((s) => s.activeFormats);
  const setActiveFormats = useEditorStore((s) => s.setActiveFormats);

  const { insertHtmlAtCursor, insertAtCursor } = useCursorInsertionActions({
    editorRef,
    wysiwygRef,
    savedVisualRangeRef,
    editorMode,
    restoreVisualSelection,
    focusVisualEditorEnd,
    updateContentFromWysiwyg,
    scrollCaretIntoView,
  });

  const { handleMarkdownFormat } = useMarkdownFormatActions({
    editorRef,
    saveCursorPosition,
    t,
  });

  const { fmtVisual } = useWysiwygFormatActions({
    wysiwygRef,
    savedVisualRangeRef,
    restoreVisualSelection,
    focusVisualEditorEnd,
    getVisualSelectionHtml,
    insertHtmlAtCursor,
    updateContentFromWysiwyg,
  });

  const { toggleVisualList } = useWysiwygListToggle({
    wysiwygRef,
    savedVisualRangeRef,
    restoreVisualSelection,
    focusVisualEditorEnd,
    updateContentFromWysiwyg,
    scrollCaretIntoView,
  });

  const fmt = useCallback((prefix: string, suffix: string = prefix) => {
    if (editorMode === 'visual') {
      fmtVisual(prefix, suffix);
      return;
    }

    if (!editorRef.current) return;

    if (prefix === '**' || prefix === '*' || prefix === '`' || prefix === '~~' || prefix === '<sub>' || prefix === '<sup>' || prefix === '<div class="phishy">') {
      handleMarkdownFormat(prefix, suffix);
      return;
    }

    const range = getSelectionOrWord();
    const liveMarkdownContent = editorRef.current?.value ?? useEditorStore.getState().content;

    if (range.text.length === 0) {
      const textToInsert = prefix + suffix;
      const newContent = liveMarkdownContent.substring(0, range.s) + textToInsert + liveMarkdownContent.substring(range.e);
      useEditorStore.getState().setContent(newContent);
      setTimeout(() => {
        if (!editorRef.current) return;
        editorRef.current.focus({ preventScroll: true });
        editorRef.current.setSelectionRange(range.s + prefix.length, range.s + prefix.length);
      }, 0);
    } else {
      const leadingSpaces = range.text.slice(0, range.text.length - range.text.trimStart().length);
      const trailingSpaces = range.text.slice(range.text.trimEnd().length);
      const trimmed = range.text.trim();
      const newText = trimmed ? (leadingSpaces + prefix + trimmed + suffix + trailingSpaces) : (prefix + suffix);
      const newContent = liveMarkdownContent.substring(0, range.s) + newText + liveMarkdownContent.substring(range.e);
      useEditorStore.getState().setContent(newContent);
      setTimeout(() => {
        if (!editorRef.current) return;
        editorRef.current.focus({ preventScroll: true });
        editorRef.current.setSelectionRange(
          range.s + leadingSpaces.length + prefix.length,
          range.s + leadingSpaces.length + prefix.length + trimmed.length
        );
      }, 0);
    }
  }, [editorMode, editorRef, fmtVisual, getSelectionOrWord, handleMarkdownFormat]);

  const { fmtLine, handleLink, handleIndent } = useLineLinkAndIndentActions({
    editorRef,
    editorMode,
    saveCursorPosition,
    getSelectionOrWord,
    getVisualSelectionHtml,
    restoreVisualSelection,
    insertHtmlAtCursor,
    updateContentFromWysiwyg,
    toggleVisualList,
    fmt,
    promptDialog,
    t,
  });

  return {
    activeFormats,
    setActiveFormats,
    insertHtmlAtCursor,
    insertAtCursor,
    handleMarkdownFormat,
    fmt,
    fmtLine,
    handleLink,
    handleIndent,
  };
}
