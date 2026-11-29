import React from 'react';
import { WorkspaceDOMRefs } from '../useWorkspaceDOMRefs';
import { WorkspaceEditorState } from '../useWorkspaceEditorState';

export interface UseAppWorkspaceSuiteParams {
  // Domain Suites
  auth: any;
  publishingSuite?: any;
  postSettings: any;
  draftsManager: any;
  publishingQueue: any;
  publishingManager: any;
  editorCore: any;
  gallery: any;
  pwa: any;
  themeAndStyles: any;
  appUI: any;
  floatingWidget: any;
  appPublishing: any;
  appBackup: any;
  readerBlockchainActions: any;
  typingSound: any;

  // Bundled refs and editor state
  domRefs?: WorkspaceDOMRefs;
  editorState?: WorkspaceEditorState;

  // DOM Refs (optional when domRefs is provided)
  editorPaneRef?: React.RefObject<HTMLDivElement | null>;
  editorRef?: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef?: React.RefObject<HTMLDivElement | null>;
  previewRef?: React.RefObject<HTMLDivElement | null>;
  previewPaneRef?: React.RefObject<HTMLDivElement | null>;
  fileInputRef?: React.RefObject<HTMLInputElement | null>;
  scrollRef?: React.RefObject<HTMLDivElement | null>;
  isSyncingRef?: React.MutableRefObject<boolean>;
  wysiwygLocalBackupTimeoutRef?: React.MutableRefObject<number | null>;
  wysiwygSyncTimeoutRef?: React.MutableRefObject<number | null>;
  lastSyncContentRef?: React.MutableRefObject<string>;

  // Viewport & Layout
  vvHeight: number;
  viewportHeight: number;
  offsetTop: number;
  keyboardOffset: number | null;
  isKeyboardOpen: boolean;
  performanceMode?: boolean;
  setPerformanceMode?: (val: boolean) => void;
  getMotionConfig: () => any;
  getSidebarMotionConfig: () => any;

  // State variables (optional when editorState/stores are used)
  lang: any;
  setLang: (lang: any) => void;
  t: (key: any) => string;
  pubTitle: string;
  setPubTitle: (t: string) => void;
  pubTags: string;
  setPubTags: (t: string) => void;
  splitWords?: number;
  setSplitWords?: (w: number) => void;
  activeMobileTab?: 'editor' | 'preview';
  setActiveMobileTab?: (tab: 'editor' | 'preview') => void;
  isEditorFocused?: boolean;
  setIsEditorFocused?: (focused: boolean) => void;
  isMiniGalleryOpen?: boolean;
  setIsMiniGalleryOpen?: (open: boolean) => void;
  justInsertedUrl?: string | null;
  setJustInsertedUrl?: (url: string | null) => void;
  onDemandSyncEnabled?: boolean;
  setOnDemandSyncEnabled?: any;
  syncScrollEnabled?: boolean;
  setSyncScrollEnabled?: any;
  isLivePreviewEnabled?: boolean;
  toggleLivePreview?: () => void;
  settingsTab?: any;
  setSettingsTab?: (tab: any) => void;
  beautifyEnabled?: boolean;
  setBeautifyEnabled?: any;
  isAudioPresetsModalOpen?: boolean;
  setIsAudioPresetsModalOpen?: (open: boolean) => void;
  isWidgetMenuOpen?: boolean;
  setIsWidgetMenuOpen?: (open: boolean) => void;
  isSMenuOpen?: boolean;
  setIsSMenuOpen?: (open: boolean) => void;
  targetReaderPost?: any;
  setTargetReaderPost?: (post: any) => void;
  showAccountPrompt: boolean;
  setShowAccountPrompt: (show: boolean) => void;
  autoInbox: boolean;
  handleSetAutoInbox: (auto: boolean) => void;
  pubLog: any;
  setPubLog: (log: any) => void;
  clearPubLogTimer: () => void;
  systemDialog: any;
  setSystemDialog: (d: any) => void;
  confirmDialog: any;
  promptDialog: any;
  notify: any;
  quickTags: any[];
  setQuickTags: any;
  pinTag: any;
  mentions?: any[];
  setMentions?: any;
  newMention?: string;
  setNewMention?: any;
  currentUser?: string;
  contentForPublish: string;
  setContent: (c: string) => void;
  getMarked: () => any;
  TOOLS_MAP: any;

  // Header & Mobile Tools State
  showLangMenu: boolean;
  setShowLangMenu: (show: boolean) => void;
  showMobileToolsOpen: boolean;
  setShowMobileToolsOpen: (open: boolean) => void;
  showMobileTools1: boolean;
  setShowMobileTools1: (open: boolean) => void;
  showMobileTools2: boolean;
  setShowMobileTools2: (open: boolean) => void;
}
