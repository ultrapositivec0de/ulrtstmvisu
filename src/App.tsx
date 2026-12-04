import React, { useState, useEffect, useCallback } from 'react';
import { Language } from './types';
import { Buffer } from 'buffer';
import { useEditorStore } from './store';

import {
  translations,
  AVAILABLE_LANGUAGES,
  getTranslation,
  resolveInitialLanguage,
  saveLanguagePreference,
  detectDeviceLanguage,
  syncDocumentLanguage,
  LANG_STORAGE_KEY,
  LANG_LEGACY_STORAGE_KEY,
  LANG_MODE_STORAGE_KEY,
  type LanguagePreferenceMode,
  type TranslationKey,
} from './locales';
import { getMarked } from './utils/markdownParser';
import { saveFileNatively } from './utils/fileSaver';

// Custom Hooks
import { useVisualViewport } from './hooks/useVisualViewport';
import { useDrafts } from './hooks/useDrafts';
import { useImportExport } from './hooks/useImportExport';
import { useSteemAuth } from './hooks/useSteemAuth';
import { useEditorCore } from './hooks/useEditorCore';
import { useAppUI } from './hooks/useAppUI';
import { useDialogs } from './hooks/useDialogs';
import { useThemeAndStyles } from './hooks/useThemeAndStyles';
import { usePwaAndNotifications } from './hooks/usePwaAndNotifications';
import { useFloatingWidgetState } from './hooks/useFloatingWidgetState';
import { useAppNotifications } from './hooks/useAppNotifications';
import { useWindowInteractions } from './hooks/useWindowInteractions';
import { useWorkspaceDOMRefs } from './hooks/useWorkspaceDOMRefs';
import { useWorkspaceEditorState } from './hooks/useWorkspaceEditorState';
import { useWorkspaceServices } from './hooks/useWorkspaceServices';
import { useEditorUiStore } from './stores/useEditorUiStore';
import { useModalStore } from './stores/useModalStore';
import { useAppWorkspaceSuite } from './hooks/useAppWorkspaceSuite';

// Components
import { useTypingSound } from './services/audio/useTypingSound';
import { AppWorkspaceHost } from './components/screens';
import { useNodeHealthStore, formatNodeLabel } from './store/nodeHealthStore';

// Global environment setups
if (typeof window !== 'undefined') {
  (window as any).Buffer = Buffer;
}

const STORAGE_KEY_AUTOSAVE = 'steem_autosave_temp';
const STORAGE_KEY_USERS = 'steem_users_v2';

function App() {
  // 1. Authentication & Security
  const auth = useSteemAuth();
  const {
    authType,
    username,
    selectedVaultUser,
    showAccountPrompt,
    setShowAccountPrompt,
  } = auth;

  // 2. Localization (auto-detects device/browser preferences with manual override)
  const supportedLangCodes = React.useMemo(
    () => AVAILABLE_LANGUAGES.map((item) => item.code),
    [],
  );
  const initialLangResolution = React.useMemo(
    () => resolveInitialLanguage(supportedLangCodes),
    [supportedLangCodes],
  );
  const [lang, setLangState] = useState<Language>(initialLangResolution.lang);
  const [langMode, setLangMode] = useState<LanguagePreferenceMode>(initialLangResolution.mode);

  const setLang = useCallback(
    (nextSelection: Language) => {
      const resolved = saveLanguagePreference(nextSelection, supportedLangCodes);
      setLangState(resolved.lang);
      setLangMode(resolved.mode);
      useEditorStore.getState().setCurrentLang(resolved.lang);
      useEditorStore.getState().setLangMode(resolved.mode);
    },
    [supportedLangCodes],
  );

  useEffect(() => {
    useEditorStore.getState().setCurrentLang(lang);
    useEditorStore.getState().setLangMode(langMode);
    syncDocumentLanguage(lang);
    try {
      localStorage.setItem(LANG_MODE_STORAGE_KEY, langMode);
      localStorage.setItem(LANG_LEGACY_STORAGE_KEY, lang);
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang, langMode]);

  useEffect(() => {
    if (langMode !== 'auto' || typeof window === 'undefined') return;
    const handleBrowserLangChange = () => {
      const detected = detectDeviceLanguage(undefined, supportedLangCodes);
      setLangState(detected.lang);
    };
    window.addEventListener('languagechange', handleBrowserLangChange);
    return () => {
      window.removeEventListener('languagechange', handleBrowserLangChange);
    };
  }, [langMode, supportedLangCodes]);

  const t = useCallback((key: TranslationKey) => getTranslation(lang, key), [lang]);

  // 3. System Notifications & Log State
  const {
    pubLog,
    setPubLog,
    clearPubLogTimer,
    notify,
    quickTags,
    setQuickTags,
    pinTag,
    autoInbox,
    handleSetAutoInbox,
  } = useAppNotifications({ t });

  const latestToastFailover = useNodeHealthStore((s) => s.latestToastFailover);
  const clearToastFailover = useNodeHealthStore((s) => s.clearToastFailover);

  useEffect(() => {
    if (!latestToastFailover) return;
    notify(
      t('rpcFailoverToast')
        .replace('{from}', formatNodeLabel(latestToastFailover.fromNode))
        .replace('{to}', formatNodeLabel(latestToastFailover.toNode)),
      'error'
    );
    clearToastFailover(latestToastFailover.id);
  }, [latestToastFailover, clearToastFailover, notify, t]);

  // 4. System Dialogs (Confirm & Prompt)
  const { systemDialog, setSystemDialog, confirmDialog, promptDialog } = useDialogs({ t });

  // 5. Editor Store State
  const setContent = useEditorStore(state => state.setContent);

  // 6. Post Metadata & Menu State
  const [pubTitle, setPubTitle] = useState('');
  const [pubTags, setPubTags] = useState('');
  const isWidgetMenuOpen = useEditorUiStore((s) => s.isWidgetMenuOpen);
  const setIsWidgetMenuOpen = useEditorUiStore((s) => s.setIsWidgetMenuOpen);

  // 7. Audio Typing Synth Hook & Modal State
  const typingSound = useTypingSound();
  const isAudioPresetsModalOpen = useModalStore((s) => s.isAudioPresetsModalOpen);
  const setIsAudioPresetsModalOpen = useModalStore((s) => s.setIsAudioPresetsModalOpen);

  // 8. Theme, Styling & Custom CSS Variables
  const themeAndStyles = useThemeAndStyles();
  const { toolbarIconSize } = themeAndStyles;

  // 9. Navigation & Modals UI
  const appUI = useAppUI({
    isWidgetMenuOpen,
    setIsWidgetMenuOpen,
  });
  const {
    activeModal,
    setActiveModal,
    activeView,
    setActiveView,
  } = appUI;

  const contentForPublish = useEditorStore(state => activeModal === 'publish' ? state.content : '');

  // 10. Drafts & Templates
  const draftsManager = useDrafts(saveFileNatively);

  // 11. Import / Export
  const { exportBackup, importBackup } = useImportExport({
    t,
    setContent,
    setPubTitle,
    setPubTags,
    setSystemDialog,
  });

  // 12. Viewport, DOM Refs & Editor State
  const { viewportHeight: vvHeight, keyboardOffset, isKeyboardOpen, offsetTop, viewportHeight } = useVisualViewport();
  const domRefs = useWorkspaceDOMRefs();
  const editorState = useWorkspaceEditorState({
    authType,
    selectedVaultUser,
    username,
    storageKeyUsers: STORAGE_KEY_USERS,
  });

  // 13. Floating Toolbar State
  const floatingWidget = useFloatingWidgetState({
    isKeyboardOpen,
    isWidgetMenuOpen,
  });
  const {
    widgetPos,
    isWidgetVisible,
    setIsWidgetVisible,
  } = floatingWidget;

  // 14. PWA & Notifications
  const pwa = usePwaAndNotifications({
    t,
    notify,
    currentUser: editorState.currentUser,
  });

  // 15. Window Interactions & Motion
  const {
    showMobileToolsOpen,
    setShowMobileToolsOpen,
    showLangMenu,
    setShowLangMenu,
    showMobileTools1,
    setShowMobileTools1,
    showMobileTools2,
    setShowMobileTools2,
    saveLargeStorage,
    getMotionConfig,
    getSidebarMotionConfig,
  } = useWindowInteractions({
    performanceMode: editorState.performanceMode,
    hasLoadedRef: domRefs.hasLoadedRef,
    setShowNotificationList: pwa.setShowNotificationList,
  });

  // 16. Editor Core Suite (Unified Mode, Sync, Formatting, Events & Tables)
  const editorCore = useEditorCore({
    ...domRefs,
    activeView,
    activeMobileTab: editorState.activeMobileTab,
    isKeyboardOpen,
    keyboardOffset,
    widgetPos,
    toolbarIconSize,
    isWidgetVisible,
    isWidgetMenuOpen,
    setIsWidgetVisible,
    onDemandSyncEnabled: editorState.onDemandSyncEnabled,
    isEditorFocused: editorState.isEditorFocused,
    syncScrollEnabled: editorState.syncScrollEnabled,
    setActiveModal,
    promptDialog,
    notify,
    setContent,
    t,
  });

  // 17. Unified Workspace Services Suite
  const {
    publishingSuite,
    postSettings,
    publishingQueue,
    publishingManager,
    gallery,
    appBackup,
    readerBlockchainActions,
    appPublishing,
    TOOLS_MAP,
  } = useWorkspaceServices({
    t,
    notify,
    confirmDialog,
    promptDialog,
    setPubLog,
    lang,
    pubTitle,
    setPubTitle,
    pubTags,
    setPubTags,
    activeModal,
    setActiveModal,
    activeView,
    setActiveView,
    saveLargeStorage,
    STORAGE_KEY_AUTOSAVE,
    STORAGE_KEY_USERS,
    getMarked,
    auth,
    draftsManager,
    editorCore,
    pwa,
    contentForPublish,
    exportBackup,
    importBackup,
    domRefs,
    editorState,
  });

  // 18. Workspace Props Composite Suite
  const {
    headerProps,
    readerProps,
    editorProps,
    modalsHostProps,
    visualStyle,
    neonTextColored,
    isDarkMode,
  } = useAppWorkspaceSuite({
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
    isAudioPresetsModalOpen,
    setIsAudioPresetsModalOpen,
    isWidgetMenuOpen,
    setIsWidgetMenuOpen,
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
  });

  return (
    <AppWorkspaceHost
      visualStyle={visualStyle}
      neonTextColored={neonTextColored}
      isDarkMode={isDarkMode}
      performanceMode={editorState.performanceMode}
      isKeyboardOpen={isKeyboardOpen}
      vvHeight={vvHeight}
      headerProps={headerProps}
      activeView={activeView}
      readerProps={readerProps}
      editorProps={editorProps}
      modalsHostProps={modalsHostProps}
    />
  );
}

export default App;
