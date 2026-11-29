import { useRef } from 'react';
import { useEditorStore } from '../store';
import { findDomPositionForMarkdownOffset } from '../utils/editor/wysiwygOffsetMapper';
import { useWysiwygSelectionActions } from './editor/useWysiwygSelectionActions';
import { useWysiwygCursorBridge } from './editor/useWysiwygCursorBridge';

export { findDomPositionForMarkdownOffset };

export interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  code: boolean;
  strikethrough: boolean;
  sub: boolean;
  sup: boolean;
  phishy: boolean;
}

export interface UseWysiwygSyncOptions {
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  editorMode: 'markdown' | 'visual' | 'reading';
  isEditorFocused?: boolean;
  onDemandSyncEnabled?: boolean;
  scrollCaretIntoView: (block?: ScrollLogicalPosition) => void;
  cursorPositionRef: React.MutableRefObject<{ start: number; end: number } | null>;
  isSyncingRef: React.MutableRefObject<boolean>;
  wysiwygLocalBackupTimeoutRef: React.MutableRefObject<any>;
  wysiwygSyncTimeoutRef: React.MutableRefObject<any>;
  setActiveFormatsRef?: React.MutableRefObject<any>;
  t: (key: any) => string;
}

export function useWysiwygSync(options: UseWysiwygSyncOptions) {
  const {
    wysiwygRef,
    editorMode,
    onDemandSyncEnabled = false,
    scrollCaretIntoView,
    cursorPositionRef,
    isSyncingRef,
    wysiwygLocalBackupTimeoutRef,
    wysiwygSyncTimeoutRef,
    setActiveFormatsRef,
    t,
  } = options;

  const savedVisualRangeRef = useRef<Range | null>(null);
  const lastSyncContentRef = useRef<string>(useEditorStore.getState().content);
  const hasInitializedRef = useRef(false);

  const selectionActions = useWysiwygSelectionActions({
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
  });

  const cursorBridge = useWysiwygCursorBridge({
    wysiwygRef,
    scrollCaretIntoView,
    cursorPositionRef,
    isSyncingRef,
    savedVisualRangeRef,
    lastSyncContentRef,
    hasInitializedRef,
    t,
  });

  return {
    savedVisualRangeRef,
    lastSyncContentRef,
    ...selectionActions,
    ...cursorBridge,
  };
}
