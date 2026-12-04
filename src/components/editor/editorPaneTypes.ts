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

  // state
  isEditorFullScreen: boolean;
  vvHeight: number | null;
  activeMobileTab: string;
  visualStyle: string;
  isDarkMode: boolean;
  t: (key: any) => string;
  editorMode: 'visual' | 'markdown' | 'reading';
  isLivePreviewEnabled?: boolean;
  onDemandSyncEnabled: boolean;
  beautifyEnabled?: boolean;
  neonTextColored: boolean;
  isSpacingMenuOpen: boolean;
  wysiwygSpacing: number;
  editorFontSize: number;
  toolbarIconSize: number;
  activeTable: Element | null;
  tableRect: DOMRect | null;
  isTableMenuExpanded: boolean;
  isTableMenuPinned: boolean;
  isMiniGalleryOpen: boolean;
  images: any[];
  justInsertedUrl: string | null;
  keyboardOffset: number | null;
  isFullScreen: boolean;
  widgetPos: any;
  isWidgetVisible: boolean;
  isWidgetMenuOpen: boolean;
  activeFormats?: any;
  showMobileTools1: boolean;
  showMobileTools2: boolean;
  showMobileToolsOpen: boolean;
  activeModal: string | null;
  widgetNoBorder: boolean;
  performanceMode: boolean;
  floatingPos: any;
  widgetRef: React.RefObject<HTMLDivElement | null>;
  offsetTop: number;
  viewportHeight: number;
  isKeyboardOpen: boolean;
  isSidebarOpen: boolean;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  lockedToolsWidth: number | null;
  enabledTools: string[];
  menuDirection: 'up' | 'down';
  widgetOpacity: number;
  lang: string;
  pubTitle?: string;
  setPubTitle?: (val: string) => void;
  pubTags?: string;
  setPubTags?: (val: string) => void;
  drafts?: any[];
  saveDraft?: (status?: 'working' | 'ready') => void;

  // setters / handlers
  handleSetEditorMode: (mode: 'visual' | 'markdown' | 'reading') => void;
  handleExitReadingMode?: () => void;
  toggleEditorFullScreen: () => void;
  setOnDemandSyncEnabled: (val: boolean) => void;
  notify: (msg: string, type?: any) => void;
  toggleLivePreview?: () => void;
  setBeautifyEnabled?: (val: boolean) => void;
  setNeonTextColored: (val: boolean) => void;
  setIsSpacingMenuOpen: (val: boolean) => void;
  setWysiwygSpacing: (val: number) => void;
  setEditorFontSize: (val: number) => void;
  setToolbarIconSize: (val: number) => void;
  setIsTableMenuExpanded: (val: boolean) => void;
  setIsTableMenuPinned: (val: boolean) => void;
  setIsMiniGalleryOpen: (val: boolean) => void;
  setJustInsertedUrl: (val: string | null) => void;
  setWidgetPos: (val: any) => void;
  setIsWidgetVisible: (val: boolean) => void;
  setIsWidgetMenuOpen: (val: boolean) => void;
  setShowMobileTools1: (val: boolean) => void;
  setShowMobileTools2: (val: boolean) => void;
  setShowMobileToolsOpen: (val: boolean) => void;
  setActiveModal: (val: string | null) => void;
  setSettingsTab: (val: any) => void;
  setLockedToolsWidth: (val: number) => void;
  setEnabledTools: (val: string[]) => void;
  setWidgetOpacity: (val: number) => void;
  setWidgetNoBorder: (val: boolean) => void;

  // editor functions
  saveCursorPosition: (immediate?: boolean) => void;
  setIsEditorFocused: (val: boolean) => void;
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
  setContent: (content: string) => void;
  saveVisualSelection: () => void;
  updateWysiwygEmptyStatus: (el: HTMLDivElement | null) => void;
  deleteActiveTableRow: () => void;
  deleteActiveTableCol: () => void;
  deleteActiveTable: () => void;
  insertImage: (url: string, name: string, format: any) => void;
  insertAtCursor: (text: string) => void;
  confirmDialog: any;
  handleWidgetAction: (action: any, e?: any) => void;
  moveTool: (index: any, direction: any) => void;
  toggleTool: (toolName: string) => void;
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
