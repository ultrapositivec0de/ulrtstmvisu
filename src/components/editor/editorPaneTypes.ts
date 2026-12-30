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
  TOOLS_MAP: any;
  scrollCaretIntoView?: (block?: ScrollLogicalPosition) => void;
  typingSound?: ReturnType<typeof useTypingSound>;
  onOpenAudioPresetsModal?: () => void;
  uploadImageFiles?: (rawFiles: File[], options?: any) => Promise<void>;
}

export const getEditorBottomSpacingClass = (
  isKeyboardOpen: boolean,
  widgetPos: string,
  isEditorFullScreen: boolean,
  isFullScreen: boolean
): string => {
  if (isKeyboardOpen) {
    return "pb-44 mb-2 lg:pb-20 lg:mb-2";
  }
  if (widgetPos === 'bottom') {
    return "pb-44 mb-[5.5rem] lg:pb-28 lg:mb-8";
  }
  if (widgetPos === 'floating') {
    return isEditorFullScreen || isFullScreen
      ? "pb-44 mb-[5rem] lg:pb-28 lg:mb-6"
      : "pb-44 mb-[5rem] lg:pb-24 lg:mb-6";
  }
  return isEditorFullScreen || isFullScreen
    ? "pb-44 mb-2 lg:pb-16 lg:mb-2"
    : "pb-44 mb-[5rem] lg:pb-16 lg:mb-2";
};
