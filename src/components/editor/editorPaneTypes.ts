import React from 'react';
import { useTypingSound } from '../../services/audio/useTypingSound';

export interface EditorPaneProps {
  // refs
  editorPaneRef: React.RefObject<HTMLDivElement | null>;
  editorRef: React.RefObject<any>;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  isSyncingRef: React.RefObject<boolean>;
  wysiwygLocalBackupTimeoutRef: React.MutableRefObject<any>;
  wysiwygSyncTimeoutRef: React.MutableRefObject<any>;
  lastSyncContentRef: React.MutableRefObject<string>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  widgetRef: React.RefObject<HTMLDivElement | null>;
  scrollRef: React.RefObject<HTMLDivElement | null>;

  // non-store state & viewport metrics
  vvHeight: number | null;
  visualStyle: string;
  isDarkMode: boolean;
  editorMode: 'visual' | 'markdown' | 'reading';
  neonTextColored: boolean;
  isSpacingMenuOpen: boolean;
  wysiwygSpacing: number;
  editorFontSize: number;
  toolbarIconSize: number;
  activeTable: Element | null;
  tableRect: DOMRect | null;
  isTableMenuExpanded: boolean;
  isTableMenuPinned: boolean;
  images: any[];
  justInsertedUrl: string | null;
  keyboardOffset: number | null;
  performanceMode: boolean;
  offsetTop: number;
  viewportHeight: number;
  isKeyboardOpen: boolean;
  drafts?: any[];
  saveDraft?: (status?: 'working' | 'ready') => void;

  // non-store setters / handlers
  handleSetEditorMode: (mode: 'visual' | 'markdown' | 'reading') => void;
  handleExitReadingMode?: () => void;
  toggleEditorFullScreen: () => void;
  setNeonTextColored: (val: boolean) => void;
  setIsSpacingMenuOpen: (val: boolean) => void;
  setWysiwygSpacing: (val: number) => void;
  setEditorFontSize: (val: number) => void;
  setToolbarIconSize: (val: number) => void;
  setIsTableMenuExpanded: (val: boolean) => void;
  setIsTableMenuPinned: (val: boolean) => void;
  setJustInsertedUrl: (val: string | null) => void;

  // editor runtime functions
  saveCursorPosition: (immediate?: boolean) => void;
  handleEditorKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  handleEditorScroll: (e: React.UIEvent<HTMLTextAreaElement>) => void;
  showWidget: (clientX: number, clientY: number) => void;
  handleWysiwygBeforeInput: (e: any) => void;
  handleWysiwygKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  isImageAndProxyUrl: (url: string) => boolean;
  insertHtmlAtCursor: (html: string) => void;
  updateContentFromWysiwyg: (forceImmediate?: boolean) => void;
  htmlToMarkdown: (html: string) => string;
  convertBareImageUrlsToMarkdown: (text: string) => string;
  getMarked: () => any;
  saveVisualSelection: () => void;
  updateWysiwygEmptyStatus: (el: HTMLDivElement | null) => void;
  deleteActiveTableRow: () => void;
  deleteActiveTableCol: () => void;
  deleteActiveTable: () => void;
  insertImage: (url: string, name: string, format: any) => void;
  insertAtCursor: (text: string) => void;
  handleWidgetAction: (action: any, e?: any) => void;
  fmt: (format: string, value?: string) => void;
  fmtLine: (format: string) => void;
  handleIndent: any;
  handleLink: () => void;
  importTable: () => void;
  performUndo?: () => Promise<boolean> | boolean;
  performRedo?: () => Promise<boolean> | boolean;
  TOOLS_MAP: any;
  scrollCaretIntoView?: (block?: ScrollLogicalPosition) => void;
  typingSound?: ReturnType<typeof useTypingSound>;
  onOpenAudioPresetsModal?: () => void;
  uploadImageFiles?: (rawFiles: File[], options?: any) => Promise<void>;
  prepareGalleryUpload?: () => void;
}

export interface EditorBottomClearanceOptions {
  isKeyboardOpen: boolean;
  isMobileLayout: boolean;
  widgetPos: string;
  isEditorFullScreen: boolean;
  isFullScreen: boolean;
}

export const getEditorBottomClearanceValue = ({
  isKeyboardOpen,
  isMobileLayout,
  widgetPos,
  isEditorFullScreen,
  isFullScreen,
}: EditorBottomClearanceOptions): string => {
  if (widgetPos === 'hidden') {
    return 'var(--editor-widget-gap, 1rem)';
  }
  if (widgetPos === 'floating') {
    return 'calc(var(--editor-widget-gap, 1rem) + 0.5rem)';
  }
  if (isKeyboardOpen) {
    return 'calc(0.5rem + var(--widget-actual-height, 3rem) + var(--editor-widget-gap, 1rem))';
  }
  if (isMobileLayout) {
    if (isEditorFullScreen || isFullScreen) {
      return 'calc(0.5rem + var(--widget-actual-height, 3rem) + var(--editor-widget-gap, 1rem))';
    }
    return 'calc(max(0px, var(--app-floating-widget-bottom, 0px) - var(--app-content-bottom-padding, 0px)) + var(--widget-actual-height, 3rem) + var(--editor-widget-gap, 1rem))';
  }
  if (isEditorFullScreen || isFullScreen) {
    return 'calc(2rem + var(--widget-actual-height, 3rem) + 0.75rem + var(--editor-widget-gap, 1rem))';
  }
  return 'calc(var(--widget-actual-height, 3rem) + 1rem + var(--editor-widget-gap, 1rem))';
};

export const getEditorBottomSpacingClass = (
  _isKeyboardOpen: boolean,
  _widgetPos: string,
  _isEditorFullScreen: boolean,
  _isFullScreen: boolean
): string => {
  return 'mb-0 pb-[var(--editor-bottom-clearance,5rem)]';
};

