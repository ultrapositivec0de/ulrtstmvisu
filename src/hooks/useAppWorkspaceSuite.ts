import { useSidebarProps } from './useSidebarProps';
import { useEditorPaneProps } from './useEditorPaneProps';
import { useModalsProps } from './useModalsProps';
import { APP_CHANGELOG, getChangelogText } from '../data/changelog';
import { useModalStore } from '../stores/useModalStore';
import { useEditorUiStore } from '../stores/useEditorUiStore';
import { useEditorStore } from '../stores/useEditorStore';
import { useAppUIStore } from '../stores/useAppUIStore';
import { usePerformanceStore } from '../stores/usePerformanceStore';
import { type UseAppWorkspaceSuiteParams } from './workspace/workspaceSuiteTypes';
import {
  buildWorkspaceHeaderProps,
  buildWorkspaceScreenBundles,
} from './workspace/buildWorkspaceViewProps';

export type { UseAppWorkspaceSuiteParams };

export function useAppWorkspaceSuite(params: UseAppWorkspaceSuiteParams) {
  const {
    auth,
    publishingSuite,
    postSettings,
    draftsManager,
    publishingQueue,
    publishingManager,
    editorCore,
    gallery,
    pwa,
    themeAndStyles,
    appUI,
    floatingWidget,
    appPublishing,
    appBackup,
    readerBlockchainActions,
    typingSound,
    vvHeight,
    viewportHeight,
    offsetTop,
    keyboardOffset,
    isKeyboardOpen,
    getMotionConfig,
    getSidebarMotionConfig,
    lang,
    setLang,
    t,
    pubTitle,
    setPubTitle,
    pubTags,
    setPubTags,
    showAccountPrompt,
    setShowAccountPrompt,
    autoInbox,
    handleSetAutoInbox,
    pubLog,
    setPubLog,
    clearPubLogTimer,
    systemDialog,
    setSystemDialog,
    confirmDialog,
    promptDialog,
    notify,
    quickTags,
    setQuickTags,
    pinTag,
    contentForPublish,
    setContent,
    getMarked,
    TOOLS_MAP,
    showLangMenu,
    setShowLangMenu,
    showMobileToolsOpen,
    setShowMobileToolsOpen,
    showMobileTools1,
    setShowMobileTools1,
    showMobileTools2,
    setShowMobileTools2,
    domRefs,
    editorState,
  } = params;

  const editorPaneRef = (domRefs?.editorPaneRef ?? params.editorPaneRef)!;
  const editorRef = (domRefs?.editorRef ?? params.editorRef)!;
  const wysiwygRef = (domRefs?.wysiwygRef ?? params.wysiwygRef)!;
  const previewRef = (domRefs?.previewRef ?? params.previewRef)!;
  const previewPaneRef = (domRefs?.previewPaneRef ?? params.previewPaneRef)!;
  const fileInputRef = (domRefs?.fileInputRef ?? params.fileInputRef)!;
  const scrollRef = (domRefs?.scrollRef ?? params.scrollRef)!;
  const isSyncingRef = (domRefs?.isSyncingRef ?? params.isSyncingRef)!;
  const wysiwygLocalBackupTimeoutRef = (domRefs?.wysiwygLocalBackupTimeoutRef ?? params.wysiwygLocalBackupTimeoutRef)!;
  const wysiwygSyncTimeoutRef = (domRefs?.wysiwygSyncTimeoutRef ?? params.wysiwygSyncTimeoutRef)!;
  const lastSyncContentRef = (domRefs?.lastSyncContentRef ?? params.lastSyncContentRef)!;

  const uiStore = useEditorUiStore();
  const modalStore = useModalStore();
  const editorStore = useEditorStore();
  const appUIStore = useAppUIStore();
  const perfStore = usePerformanceStore();

  const performanceMode = editorState?.performanceMode ?? params.performanceMode ?? perfStore.performanceMode;
  const setPerformanceMode = editorState?.setPerformanceMode ?? params.setPerformanceMode ?? perfStore.setPerformanceMode;
  const splitWords = editorState?.splitWords ?? params.splitWords ?? uiStore.splitWords;
  const setSplitWords = editorState?.setSplitWords ?? params.setSplitWords ?? uiStore.setSplitWords;
  const activeMobileTab = editorState?.activeMobileTab ?? params.activeMobileTab ?? uiStore.activeMobileTab;
  const setActiveMobileTab = editorState?.setActiveMobileTab ?? params.setActiveMobileTab ?? uiStore.setActiveMobileTab;
  const isEditorFocused = editorState?.isEditorFocused ?? params.isEditorFocused ?? uiStore.isEditorFocused;
  const setIsEditorFocused = editorState?.setIsEditorFocused ?? params.setIsEditorFocused ?? uiStore.setIsEditorFocused;
  const isMiniGalleryOpen = editorState?.isMiniGalleryOpen ?? params.isMiniGalleryOpen ?? uiStore.isMiniGalleryOpen;
  const setIsMiniGalleryOpen = editorState?.setIsMiniGalleryOpen ?? params.setIsMiniGalleryOpen ?? uiStore.setIsMiniGalleryOpen;
  const justInsertedUrl = editorState?.justInsertedUrl ?? params.justInsertedUrl ?? uiStore.justInsertedUrl;
  const setJustInsertedUrl = editorState?.setJustInsertedUrl ?? params.setJustInsertedUrl ?? uiStore.setJustInsertedUrl;
  const onDemandSyncEnabled = editorState?.onDemandSyncEnabled ?? params.onDemandSyncEnabled ?? uiStore.onDemandSyncEnabled;
  const setOnDemandSyncEnabled = editorState?.setOnDemandSyncEnabled ?? params.setOnDemandSyncEnabled ?? uiStore.setOnDemandSyncEnabled;
  const syncScrollEnabled = editorState?.syncScrollEnabled ?? params.syncScrollEnabled ?? editorStore.syncScrollEnabled;
  const setSyncScrollEnabled = editorState?.setSyncScrollEnabled ?? params.setSyncScrollEnabled ?? editorStore.setSyncScrollEnabled;
  const isLivePreviewEnabled = editorState?.isLivePreviewEnabled ?? params.isLivePreviewEnabled ?? editorStore.isLivePreviewEnabled;
  const toggleLivePreview = editorState?.toggleLivePreview ?? params.toggleLivePreview ?? editorStore.toggleLivePreview;
  const settingsTab = editorState?.settingsTab ?? params.settingsTab ?? appUIStore.settingsTab;
  const setSettingsTab = editorState?.setSettingsTab ?? params.setSettingsTab ?? appUIStore.setSettingsTab;
  const beautifyEnabled = editorState?.beautifyEnabled ?? params.beautifyEnabled ?? editorStore.beautifyEnabled;
  const setBeautifyEnabled = editorState?.setBeautifyEnabled ?? params.setBeautifyEnabled ?? editorStore.setBeautifyEnabled;
  const isSMenuOpen = editorState?.isSMenuOpen ?? params.isSMenuOpen ?? modalStore.isSMenuOpen;
  const setIsSMenuOpen = editorState?.setIsSMenuOpen ?? params.setIsSMenuOpen ?? modalStore.setIsSMenuOpen;
  const targetReaderPost = editorState?.targetReaderPost ?? params.targetReaderPost ?? uiStore.targetReaderPost;
  const setTargetReaderPost = editorState?.setTargetReaderPost ?? params.setTargetReaderPost ?? uiStore.setTargetReaderPost;
  const mentions = editorState?.mentions ?? params.mentions ?? uiStore.mentions;
  const setMentions = editorState?.setMentions ?? params.setMentions ?? uiStore.setMentions;
  const newMention = editorState?.newMention ?? params.newMention ?? uiStore.newMention;
  const setNewMention = editorState?.setNewMention ?? params.setNewMention ?? uiStore.setNewMention;
  const currentUser = editorState?.currentUser ?? params.currentUser ?? '';
  const editingPermlink = editorState?.editingPermlink ?? editorStore.editingPermlink;
  const setEditingPermlink = editorState?.setEditingPermlink ?? editorStore.setEditingPermlink;
  const editingOriginalTitle = editorState?.editingOriginalTitle ?? editorStore.editingOriginalTitle;
  const setEditingOriginalTitle = editorState?.setEditingOriginalTitle ?? editorStore.setEditingOriginalTitle;

  const isWidgetMenuOpen = params.isWidgetMenuOpen ?? uiStore.isWidgetMenuOpen;
  const setIsWidgetMenuOpen = params.setIsWidgetMenuOpen ?? uiStore.setIsWidgetMenuOpen;
  const isAudioPresetsModalOpen = params.isAudioPresetsModalOpen ?? modalStore.isAudioPresetsModalOpen;
  const setIsAudioPresetsModalOpen = params.setIsAudioPresetsModalOpen ?? modalStore.setIsAudioPresetsModalOpen;
  const showTableSelector = modalStore.isTableSelectorOpen;
  const setShowTableSelector = modalStore.setIsTableSelectorOpen;

  const {
    isDarkMode, setIsDarkMode, visualStyle, neonTextColored, setNeonTextColored,
    editorFontSize, setEditorFontSize, toolbarIconSize, setToolbarIconSize,
    wysiwygSpacing, setWysiwygSpacing, isSpacingMenuOpen, setIsSpacingMenuOpen,
  } = themeAndStyles;

  const {
    activeModal, setActiveModal, activeView, setActiveView,
    isSidebarOpen, setIsSidebarOpen, isFullScreen, isEditorFullScreen,
    toggleFullScreen, toggleEditorFullScreen, isTauriEnv, isNeutralinoEnv,
  } = appUI;

  const { drafts, templates, currentDraftId, setCurrentDraftId } = draftsManager;
  const { saveDraft, handleEditPost } = appPublishing;
  const { queue } = publishingQueue;
  const { downloadFile } = appBackup;
  const { widgetPos } = floatingWidget;

  const sidebarProps = useSidebarProps({
    gallery,
    auth,
    isSidebarOpen,
    setIsSidebarOpen,
    getSidebarMotionConfig,
    fileInputRef,
    performanceMode,
    setPerformanceMode,
    setActiveModal,
    notify,
    t,
  });

  const editorPaneProps = useEditorPaneProps({
    modeManager: editorCore.modeManager,
    wysiwygSync: editorCore.wysiwygSync,
    editorFormat: editorCore.editorFormat,
    editorEvents: editorCore.editorEvents,
    tableOps: editorCore.tableOps,
    floatingWidget,
    gallery,
    editorPaneRef,
    editorRef,
    wysiwygRef,
    isSyncingRef,
    wysiwygLocalBackupTimeoutRef,
    wysiwygSyncTimeoutRef,
    lastSyncContentRef,
    fileInputRef,
    scrollRef,
    isEditorFullScreen,
    isFullScreen,
    vvHeight,
    viewportHeight,
    offsetTop,
    activeMobileTab,
    visualStyle,
    isDarkMode,
    typingSound,
    onOpenAudioPresetsModal: () => setIsAudioPresetsModalOpen(true),
    isLivePreviewEnabled,
    onDemandSyncEnabled,
    beautifyEnabled,
    neonTextColored,
    isSpacingMenuOpen,
    wysiwygSpacing,
    editorFontSize,
    toolbarIconSize,
    keyboardOffset,
    performanceMode,
    isKeyboardOpen,
    isSidebarOpen,
    isWidgetMenuOpen,
    setIsWidgetMenuOpen,
    lang,
    pubTitle,
    setPubTitle,
    pubTags,
    setPubTags,
    drafts,
    saveDraft,
    toggleEditorFullScreen,
    setOnDemandSyncEnabled,
    notify,
    toggleLivePreview,
    setBeautifyEnabled,
    setNeonTextColored,
    setIsSpacingMenuOpen,
    setWysiwygSpacing,
    setEditorFontSize,
    setToolbarIconSize,
    isMiniGalleryOpen,
    setIsMiniGalleryOpen,
    setJustInsertedUrl,
    justInsertedUrl,
    showMobileTools1,
    showMobileTools2,
    showMobileToolsOpen,
    setShowMobileTools1,
    setShowMobileTools2,
    setShowMobileToolsOpen,
    activeModal,
    setActiveModal,
    setSettingsTab,
    setIsEditorFocused,
    confirmDialog,
    TOOLS_MAP,
    t,
  });

  const modalsProps = useModalsProps({
    auth,
    postSettings,
    draftsManager,
    publishingQueue,
    publishingManager,
    tableOps: editorCore.tableOps,
    appBackup,
    gallery,
    pwa,
    themeAndStyles,
    appUI,
    floatingWidget,
    appPublishing,
    performanceMode,
    setPerformanceMode,
    notify,
    confirmDialog,
    promptDialog,
    lang,
    pubTitle,
    setPubTitle,
    pubTags,
    setPubTags,
    contentForPublish,
    mentions,
    pubLog,
    setPubLog,
    setContent,
    insertAtCursor: editorCore.insertAtCursor,
    splitWords,
    setSplitWords,
    editorMode: editorCore.editorMode,
    wysiwygRef,
    isSyncingRef,
    getMarked,
    setMentions,
    newMention,
    setNewMention,
    isSMenuOpen,
    setIsSMenuOpen,
    beautifyEnabled,
    setBeautifyEnabled,
    settingsTab,
    setSettingsTab,
    setLang,
    syncScrollEnabled,
    setSyncScrollEnabled,
    appChangelog: APP_CHANGELOG,
    getChangelogText,
    quickTags,
    setQuickTags,
    pinTag,
    editingPermlink,
    setEditingPermlink,
    editingOriginalTitle,
    setEditingOriginalTitle,
    isPubTitleManuallyEdited: publishingSuite?.isPubTitleManuallyEdited ?? false,
    setIsPubTitleManuallyEdited: publishingSuite?.setIsPubTitleManuallyEdited,
    allowTitleChangeInEdit: publishingSuite?.allowTitleChangeInEdit ?? false,
    setAllowTitleChangeInEdit: publishingSuite?.setAllowTitleChangeInEdit,
    t,
  });

  const headerProps = buildWorkspaceHeaderProps({
    setIsSMenuOpen,
    visualStyle,
    activeView,
    setActiveView,
    editorCore,
    TOOLS_MAP,
    saveDraft,
    downloadFile,
    templates,
    mentions,
    queue,
    setPubTitle,
    setPubTags,
    setCurrentDraftId,
    pwa,
    setTargetReaderPost,
    lang,
    setLang,
    showLangMenu,
    setShowLangMenu,
    isDarkMode,
    setIsDarkMode,
    setThemeColor: themeAndStyles.setThemeColor,
    performanceMode,
    showMobileToolsOpen,
    setShowMobileToolsOpen,
    showMobileTools1,
    setShowMobileTools1,
    showMobileTools2,
    setShowMobileTools2,
    getMotionConfig,
    editorRef,
    wysiwygRef,
    isSyncingRef,
    getMarked,
    confirmDialog,
    setSettingsTab,
    isTauriEnv,
    isNeutralinoEnv,
    editingPermlink,
    setEditingPermlink,
    setEditingOriginalTitle,
    setBeneficiaries: postSettings?.setBeneficiaries,
    publishingSuite,
    notify,
    t,
  });

  const { readerProps, editorProps, modalsHostProps } = buildWorkspaceScreenBundles({
    lang,
    t,
    editorFontSize,
    setEditorFontSize,
    handleEditPost,
    readerBlockchainActions,
    auth,
    gallery,
    pwa,
    currentUser,
    targetReaderPost,
    setActiveModal,
    sidebarProps,
    editorPaneProps,
    isEditorFullScreen,
    isFullScreen,
    visualStyle,
    isDarkMode,
    editorMode: editorCore.editorMode,
    previewRef,
    previewPaneRef,
    activeMobileTab,
    setActiveMobileTab,
    isLivePreviewEnabled,
    toggleLivePreview,
    syncScrollEnabled,
    setSyncScrollEnabled,
    toggleFullScreen,
    widgetPos,
    pubTitle,
    setPubTitle,
    activeModal,
    isSidebarOpen,
    setIsSidebarOpen,
    setSettingsTab,
    isKeyboardOpen,
    fileInputRef,
    modalsProps,
    showAccountPrompt,
    setShowAccountPrompt,
    autoInbox,
    handleSetAutoInbox,
    pubLog,
    setPubLog,
    clearPubLogTimer,
    setActiveView,
    setTargetReaderPost,
    showTableSelector,
    setShowTableSelector,
    editorCore,
    isAudioPresetsModalOpen,
    setIsAudioPresetsModalOpen,
    typingSound,
    systemDialog,
    setSystemDialog,
  });

  return {
    headerProps,
    readerProps,
    editorProps,
    modalsHostProps,
    visualStyle,
    neonTextColored,
    isDarkMode,
    isEditorFocused,
  };
}
