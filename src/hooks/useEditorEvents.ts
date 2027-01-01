import { useCallback } from 'react';
import { ActiveFormats } from './useWysiwygSync';
import { useEditorScrollAndCaretSync } from './editor/events/useEditorScrollAndCaretSync';
import { useMarkdownKeyDown } from './editor/events/useMarkdownKeyDown';
import { useWysiwygHeadingBreakout } from './editor/events/useWysiwygHeadingBreakout';
import { useWysiwygKeyDown } from './editor/events/useWysiwygKeyDown';

export interface UseEditorEventsOptions {
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  previewPaneRef: React.RefObject<HTMLDivElement | null>;
  savedVisualRangeRef: React.MutableRefObject<Range | null>;

  syncScrollEnabled: boolean;
  isKeyboardOpen: boolean;
  keyboardOffset?: number;
  widgetPos: any;
  toolbarIconSize: number;
  isWidgetVisible: boolean;
  isWidgetMenuOpen: boolean;
  setIsWidgetVisible: (visible: boolean) => void;

  activeFormats: ActiveFormats;
  setActiveFormats: React.Dispatch<React.SetStateAction<ActiveFormats>>;

  saveCursorPosition: () => void;
  updateContentFromWysiwygRef: React.MutableRefObject<((forceImmediate?: boolean) => void) | null>;
  fmt: (marker: string) => void;
  fmtLine?: (prefix: string) => void;
  handleLink: () => void;
  insertHtmlAtCursor: (html: string) => void;
  handleIndent: (dir?: 'in' | 'out') => void;
  onUndo?: () => Promise<boolean> | boolean;
  onRedo?: () => Promise<boolean> | boolean;
  recordBeforeMutation?: (immediate?: boolean) => void;
}

export function useEditorEvents(options: UseEditorEventsOptions) {
  const {
    fmtLine,
    editorRef,
    wysiwygRef,
    previewPaneRef,
    savedVisualRangeRef,
    syncScrollEnabled,
    isKeyboardOpen,
    keyboardOffset,
    widgetPos,
    toolbarIconSize,
    activeFormats,
    setActiveFormats,
    saveCursorPosition,
    updateContentFromWysiwygRef,
    fmt,
    handleLink,
    insertHtmlAtCursor,
    handleIndent,
    onUndo,
    onRedo,
    recordBeforeMutation,
  } = options;

  const updateContentFromWysiwyg = useCallback(
    (forceImmediate = false) => {
      if (updateContentFromWysiwygRef.current) {
        updateContentFromWysiwygRef.current(forceImmediate);
      }
    },
    [updateContentFromWysiwygRef]
  );

  const { scrollCaretIntoView, handleEditorScroll } = useEditorScrollAndCaretSync({
    editorRef,
    wysiwygRef,
    previewPaneRef,
    syncScrollEnabled,
    isKeyboardOpen,
    keyboardOffset,
    widgetPos,
    toolbarIconSize,
  });

  const { handleEditorKeyDown } = useMarkdownKeyDown({
    editorRef,
    saveCursorPosition,
    setActiveFormats,
    scrollCaretIntoView,
    onUndo,
    onRedo,
    recordBeforeMutation,
  });

  const { tryHeadingEnterBreakout, handleWysiwygBeforeInput } = useWysiwygHeadingBreakout({
    wysiwygRef,
    savedVisualRangeRef,
    updateContentFromWysiwyg,
    scrollCaretIntoView,
  });

  const { handleWysiwygKeyDown } = useWysiwygKeyDown({
    wysiwygRef,
    savedVisualRangeRef,
    activeFormats,
    setActiveFormats,
    updateContentFromWysiwyg,
    tryHeadingEnterBreakout,
    scrollCaretIntoView,
    fmt,
    fmtLine,
    handleLink,
    insertHtmlAtCursor,
    handleIndent,
    onUndo,
    onRedo,
  });

  return {
    scrollCaretIntoView,
    handleEditorScroll,
    handleEditorKeyDown,
    tryHeadingEnterBreakout,
    handleWysiwygBeforeInput,
    handleWysiwygKeyDown,
  };
}
