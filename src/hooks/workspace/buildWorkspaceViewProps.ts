import React from 'react';
import { type HeaderProps } from '../../components/header/Header';
import { type ReaderScreenProps } from '../../components/screens/ReaderScreen';
import { type EditorScreenProps } from '../../components/screens/EditorScreen';
import { type AppModalsHostProps } from '../../components/modals/AppModalsHost';
import { type AppModalsProps } from '../../components/modals/AppModals';
import { type SidebarProps } from '../../components/sidebar/Sidebar';
import { type EditorPaneProps } from '../../components/editor/EditorPane';

export interface WorkspaceHeaderBuilderInput {
  setIsSMenuOpen: (open: boolean) => void;
  visualStyle: any;
  activeView: any;
  setActiveView: (v: any) => void;
  editorCore: any;
  TOOLS_MAP: any;
  saveDraft: any;
  downloadFile: any;
  templates: any;
  mentions: any;
  queue: any;
  setPubTitle: (t: string) => void;
  setPubTags: (t: string) => void;
  setCurrentDraftId: (id: string | null) => void;
  pwa: any;
  setTargetReaderPost: (post: any) => void;
  lang: any;
  setLang: (lang: any) => void;
  showLangMenu: boolean;
  setShowLangMenu: (show: boolean) => void;
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
  setThemeColor?: (color: string) => void;
  performanceMode: boolean;
  showMobileToolsOpen: boolean;
  setShowMobileToolsOpen: (open: boolean) => void;
  showMobileTools1: boolean;
  setShowMobileTools1: (open: boolean) => void;
  showMobileTools2: boolean;
  setShowMobileTools2: (open: boolean) => void;
  getMotionConfig: () => any;
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  isSyncingRef: React.MutableRefObject<boolean>;
  getMarked: () => any;
  confirmDialog: any;
  setSettingsTab: (tab: any) => void;
  isTauriEnv: () => boolean;
  isNeutralinoEnv: () => boolean;
  editingPermlink: string | null;
  setEditingPermlink?: (p: string | null) => void;
  setEditingOriginalTitle?: (t: string | null) => void;
  setBeneficiaries?: (b: any[]) => void;
  publishingSuite?: any;
  notify: any;
  t: (key: any) => string;
}

export function buildWorkspaceHeaderProps(input: WorkspaceHeaderBuilderInput): HeaderProps {
  const { editorCore, pwa, publishingSuite } = input;
  return {
    setIsSMenuOpen: input.setIsSMenuOpen,
    visualStyle: input.visualStyle,
    activeView: input.activeView,
    setActiveView: input.setActiveView,
    editorMode: editorCore.editorMode,
    toolsMap: input.TOOLS_MAP,
    activeFormats: editorCore.activeFormats,
    fmt: editorCore.fmt,
    fmtLine: editorCore.fmtLine,
    handleIndent: editorCore.handleIndent,
    handleLink: editorCore.handleLink,
    importTable: editorCore.importTable,
    saveDraft: input.saveDraft,
    downloadFile: input.downloadFile,
    insertAtCursor: editorCore.insertAtCursor,
    templates: input.templates,
    mentions: input.mentions,
    queue: input.queue,
    setPubTitle: input.setPubTitle,
    setPubTags: input.setPubTags,
    setCurrentDraftId: input.setCurrentDraftId,
    notifEnabled: pwa.notifEnabled,
    setNotifEnabled: pwa.setNotifEnabled,
    visibleNotifications: pwa.visibleNotifications,
    showNotificationList: pwa.showNotificationList,
    setShowNotificationList: pwa.setShowNotificationList,
    markAllAsRead: pwa.markAllAsRead,
    setTargetReaderPost: input.setTargetReaderPost,
    lang: input.lang,
    setLang: input.setLang,
    showLangMenu: input.showLangMenu,
    setShowLangMenu: input.setShowLangMenu,
    isDarkMode: input.isDarkMode,
    setIsDarkMode: input.setIsDarkMode,
    setThemeColor: input.setThemeColor,
    performanceMode: input.performanceMode,
    showMobileToolsOpen: input.showMobileToolsOpen,
    setShowMobileToolsOpen: input.setShowMobileToolsOpen,
    showMobileTools1: input.showMobileTools1,
    setShowMobileTools1: input.setShowMobileTools1,
    showMobileTools2: input.showMobileTools2,
    setShowMobileTools2: input.setShowMobileTools2,
    isPwaInstalled: pwa.isPwaInstalled,
    handleInstallPwa: pwa.handleInstallPwa,
    getMotionConfig: input.getMotionConfig,
    editorRef: input.editorRef,
    wysiwygRef: input.wysiwygRef,
    isSyncingRef: input.isSyncingRef,
    getMarked: input.getMarked,
    confirmDialog: input.confirmDialog,
    updateWysiwygEmptyStatus: editorCore.updateWysiwygEmptyStatus,
    setSettingsTab: input.setSettingsTab,
    isTauriEnv: input.isTauriEnv,
    isNeutralinoEnv: input.isNeutralinoEnv,
    editingPermlink: input.editingPermlink,
    setEditingPermlink: input.setEditingPermlink,
    setEditingOriginalTitle: input.setEditingOriginalTitle,
    setIsPubTitleManuallyEdited: publishingSuite?.setIsPubTitleManuallyEdited,
    setAllowTitleChangeInEdit: publishingSuite?.setAllowTitleChangeInEdit,
    setBeneficiaries: input.setBeneficiaries,
    notify: input.notify,
    t: input.t,
  };
}

export interface WorkspaceViewBundlesInput {
  lang: any;
  t: (key: any) => string;
  editorFontSize: number;
  setEditorFontSize: React.Dispatch<React.SetStateAction<number>>;
  handleEditPost: any;
  readerBlockchainActions: any;
  auth: any;
  gallery: any;
  pwa: any;
  currentUser: string;
  targetReaderPost: any;
  setActiveModal: (m: any) => void;
  sidebarProps: SidebarProps;
  editorPaneProps: EditorPaneProps;
  isEditorFullScreen: boolean;
  isFullScreen: boolean;
  visualStyle: any;
  isDarkMode: boolean;
  editorMode: any;
  previewRef: React.RefObject<HTMLDivElement | null>;
  previewPaneRef: React.RefObject<HTMLDivElement | null>;
  activeMobileTab: 'editor' | 'preview';
  setActiveMobileTab: (tab: 'editor' | 'preview') => void;
  isLivePreviewEnabled: boolean;
  toggleLivePreview: () => void;
  syncScrollEnabled: boolean;
  setSyncScrollEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  toggleFullScreen: () => void;
  widgetPos: any;
  pubTitle: string;
  setPubTitle: (t: string) => void;
  activeModal: any;
  isSidebarOpen: boolean;
  setIsSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSettingsTab: (tab: any) => void;
  isKeyboardOpen: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  modalsProps: AppModalsProps;
  showAccountPrompt: boolean;
  setShowAccountPrompt: (show: boolean) => void;
  autoInbox: boolean;
  handleSetAutoInbox: (auto: boolean) => void;
  pubLog: any;
  setPubLog: (log: any) => void;
  clearPubLogTimer: () => void;
  setActiveView: (v: any) => void;
  setTargetReaderPost: (post: any) => void;
  showTableSelector: boolean;
  setShowTableSelector: (show: boolean) => void;
  editorCore: any;
  isAudioPresetsModalOpen: boolean;
  setIsAudioPresetsModalOpen: (open: boolean) => void;
  typingSound: any;
  systemDialog: any;
  setSystemDialog: (d: any) => void;
}

export function buildWorkspaceScreenBundles(input: WorkspaceViewBundlesInput): {
  readerProps: Omit<ReaderScreenProps, 'isVisible'>;
  editorProps: Omit<EditorScreenProps, 'isVisible'>;
  modalsHostProps: AppModalsHostProps;
} {
  const { auth, gallery, pwa, readerBlockchainActions, editorCore } = input;

  const readerProps: Omit<ReaderScreenProps, 'isVisible'> = {
    lang: input.lang,
    t: input.t,
    editorFontSize: input.editorFontSize,
    setEditorFontSize: input.setEditorFontSize,
    onEditPost: input.handleEditPost,
    onVote: readerBlockchainActions.handleReaderVote,
    onComment: readerBlockchainActions.handleReaderComment,
    onDeleteComment: readerBlockchainActions.handleDeleteComment,
    onUploadImage: readerBlockchainActions.handleUploadImageForReader,
    onUserUpdate: (u) => auth.setUsername(u),
    currentUser: input.currentUser,
    onMuteUser: readerBlockchainActions.handleMuteUser,
    onFollowUser: readerBlockchainActions.handleFollowUser,
    onClaimRewards: readerBlockchainActions.handleClaimRewards,
    mutedUsers: pwa.mutedUsers || [],
    targetReaderPost: input.targetReaderPost,
    rawInboxData: pwa.rawNotifications,
    authType: auth.authType,
    keychainAccounts: auth.keychainAccounts,
    vaultAccounts: auth.vaultAccounts,
    onSelectAccount: (user, type) => {
      auth.switchIdentity(user, type);
      if (type === 'VAULT') {
        gallery.setImageUploadAccount(user);
      } else {
        gallery.setImageUploadAccount('');
      }
    },
    onAddKeychainAccount: auth.addKeychainAccount,
    onOpenVaultManager: () => input.setActiveModal('keys'),
    selectedVaultUser: auth.selectedVaultUser,
  };

  const editorProps: Omit<EditorScreenProps, 'isVisible'> = {
    sidebarProps: input.sidebarProps,
    editorPaneProps: input.editorPaneProps,
    isEditorFullScreen: input.isEditorFullScreen,
    isFullScreen: input.isFullScreen,
    visualStyle: input.visualStyle,
    isDarkMode: input.isDarkMode,
    editorMode: input.editorMode,
    onSetEditorMode: editorCore.handleSetEditorMode,
    onExitReadingMode: editorCore.handleExitReadingMode,
    previewRef: input.previewRef,
    previewPaneRef: input.previewPaneRef,
    activeMobileTab: input.activeMobileTab,
    setActiveMobileTab: input.setActiveMobileTab,
    isLivePreviewEnabled: input.isLivePreviewEnabled,
    toggleLivePreview: input.toggleLivePreview,
    syncScrollEnabled: input.syncScrollEnabled,
    setSyncScrollEnabled: input.setSyncScrollEnabled,
    toggleFullScreen: input.toggleFullScreen,
    widgetPos: input.widgetPos,
    lang: input.lang,
    pubTitle: input.pubTitle,
    setPubTitle: input.setPubTitle,
    activeModal: input.activeModal,
    setActiveModal: input.setActiveModal,
    isSidebarOpen: input.isSidebarOpen,
    setIsSidebarOpen: input.setIsSidebarOpen,
    setSettingsTab: input.setSettingsTab,
    isKeyboardOpen: input.isKeyboardOpen,
    fileInputRef: input.fileInputRef,
    handleFileUpload: gallery.handleFileUpload,
    t: input.t,
  };

  const modalsHostProps: AppModalsHostProps = {
    modalsProps: input.modalsProps,
    showAccountPrompt: input.showAccountPrompt,
    setShowAccountPrompt: input.setShowAccountPrompt,
    username: auth.username,
    setUsername: auth.setUsername,
    autoInbox: input.autoInbox,
    setAutoInbox: input.handleSetAutoInbox,
    pubLog: input.pubLog,
    setPubLog: input.setPubLog,
    clearPubLogTimer: input.clearPubLogTimer,
    showNotificationPopup: pwa.showNotificationPopup,
    setShowNotificationPopup: pwa.setShowNotificationPopup,
    setActiveView: input.setActiveView,
    setNotifications: pwa.setNotifications,
    setTargetReaderPost: input.setTargetReaderPost,
    showTableSelector: input.showTableSelector,
    setShowTableSelector: input.setShowTableSelector,
    tableSelectorPos: editorCore.tableSelectorPos,
    tableImportFormat: editorCore.tableImportFormat,
    setTableImportFormat: editorCore.setTableImportFormat,
    insertAtCursor: editorCore.insertAtCursor,
    isAudioPresetsModalOpen: input.isAudioPresetsModalOpen,
    setIsAudioPresetsModalOpen: input.setIsAudioPresetsModalOpen,
    typingSound: input.typingSound,
    systemDialog: input.systemDialog,
    setSystemDialog: input.setSystemDialog,
    t: input.t,
  };

  return { readerProps, editorProps, modalsHostProps };
}
