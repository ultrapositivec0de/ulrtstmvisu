import { useEffect } from 'react';
import { useEditorStore } from '../store/editorStore';
import { usePublishStore } from '../store/publishStore';
import { useEditorUiStore } from '../store/editorUiStore';
import { useModalStore } from '../store/modalStore';
import { useNodeHealthStore, formatNodeLabel } from '../store/nodeHealthStore';
import { useTranslation, useLanguageSync } from './useTranslation';
import { getMarked } from '../utils/markdownParser';
import { saveFileNatively } from '../utils/fileSaver';
import { useVisualViewport } from './useVisualViewport';
import { useDrafts } from './useDrafts';
import { useImportExport } from './useImportExport';
import { useSteemAuth } from './useSteemAuth';
import { useEditorCore } from './useEditorCore';
import { useAppUI } from './useAppUI';
import { useDialogs } from './useDialogs';
import { useThemeAndStyles } from './useThemeAndStyles';
import { usePwaAndNotifications } from './usePwaAndNotifications';
import { useFloatingWidgetState } from './useFloatingWidgetState';
import { useAppNotifications } from './useAppNotifications';
import { useWindowInteractions } from './useWindowInteractions';
import { useWorkspaceDOMRefs } from './useWorkspaceDOMRefs';
import { useWorkspaceEditorState } from './useWorkspaceEditorState';
import { useWorkspaceServices } from './useWorkspaceServices';
import { useTypingSound } from '../services/audio/useTypingSound';

const STORAGE_KEY_AUTOSAVE = 'steem_autosave_temp';
const STORAGE_KEY_USERS = 'steem_users_v2';

export function useAppBootstrap() {
  // 1. Authentication & Security
  const auth = useSteemAuth();
  const { authType, username, selectedVaultUser } = auth;

  // 2. Localization (single source of truth in useEditorStore)
  useLanguageSync();
  const { t, lang, setLang } = useTranslation();

  // 3. System Notifications & Log State
  const notifications = useAppNotifications({ t });
  const {
    pubLog,
    setPubLog,
    notify,
    quickTags,
    setQuickTags,
    pinTag,
  } = notifications;

  const latestToastFailover = useNodeHealthStore((s) => s.latestToastFailover);
  const clearToastFailover = useNodeHealthStore((s) => s.clearToastFailover);

  useEffect(() => {
    if (!latestToastFailover) return;
    notify(
      t('rpcFailoverToast')
        .replace('{from}', formatNodeLabel(latestToastFailover.fromNode))
        .replace('{to}', formatNodeLabel(latestToastFailover.toNode)),
      'error',
    );
    clearToastFailover(latestToastFailover.id);
  }, [latestToastFailover, clearToastFailover, notify, t]);

  // 4. System Dialogs (Confirm & Prompt)
  const dialogs = useDialogs({ t });
  const { setSystemDialog, confirmDialog, promptDialog } = dialogs;

  // 5. Editor & Metadata Stores
  const setContent = useEditorStore((s) => s.setContent);
  const pubTitle = usePublishStore((s) => s.pubTitle);
  const setPubTitle = usePublishStore((s) => s.setPubTitle);
  const pubTags = usePublishStore((s) => s.pubTags);
  const setPubTags = usePublishStore((s) => s.setPubTags);
  const isWidgetMenuOpen = useEditorUiStore((s) => s.isWidgetMenuOpen);
  const setIsWidgetMenuOpen = useEditorUiStore((s) => s.setIsWidgetMenuOpen);

  // 6. Audio Typing Synth
  const typingSound = useTypingSound();
  const setIsAudioPresetsModalOpen = useModalStore((s) => s.setIsAudioPresetsModalOpen);

  // 7. Theme & Styling
  const themeAndStyles = useThemeAndStyles();
  const { toolbarIconSize } = themeAndStyles;

  // 8. Navigation & Modals UI
  const appUI = useAppUI({ isWidgetMenuOpen, setIsWidgetMenuOpen });
  const { activeModal, setActiveModal, activeView, setActiveView } = appUI;

  const contentForPublish = useEditorStore((s) => (activeModal === 'publish' ? s.content : ''));

  // 9. Drafts, Templates & Import/Export
  const draftsManager = useDrafts(saveFileNatively);
  const { exportBackup, importBackup } = useImportExport({
    t,
    setContent,
    setPubTitle,
    setPubTags,
    setSystemDialog,
  });

  // 10. Viewport, DOM Refs & Editor State
  const viewport = useVisualViewport();
  const {
    viewportHeight: vvHeight,
    keyboardOffset,
    isKeyboardOpen,
    offsetTop,
    viewportHeight,
  } = viewport;

  const domRefs = useWorkspaceDOMRefs();
  const editorState = useWorkspaceEditorState({
    authType,
    selectedVaultUser,
    username,
    storageKeyUsers: STORAGE_KEY_USERS,
  });

  // 11. Floating Toolbar State
  const floatingWidget = useFloatingWidgetState({
    isKeyboardOpen,
    isWidgetMenuOpen,
  });
  const { widgetPos, isWidgetVisible, setIsWidgetVisible } = floatingWidget;

  // 12. PWA & Notifications
  const pwa = usePwaAndNotifications({
    t,
    notify,
    currentUser: editorState.currentUser,
  });

  // 13. Window Interactions & Motion
  const windowInteractions = useWindowInteractions({
    performanceMode: editorState.performanceMode,
    hasLoadedRef: domRefs.hasLoadedRef,
    setShowNotificationList: pwa.setShowNotificationList,
  });

  // 14. Editor Core Suite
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

  // 15. Domain Services Suite
  const services = useWorkspaceServices({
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
    saveLargeStorage: windowInteractions.saveLargeStorage,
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

  return {
    auth,
    lang,
    setLang,
    t,
    pubTitle,
    setPubTitle,
    pubTags,
    setPubTags,
    contentForPublish,
    setContent,
    pubLog,
    setPubLog,
    notify,
    quickTags,
    setQuickTags,
    pinTag,
    confirmDialog,
    promptDialog,
    typingSound,
    setIsAudioPresetsModalOpen,
    themeAndStyles,
    appUI,
    draftsManager,
    viewport: { vvHeight, keyboardOffset, isKeyboardOpen, offsetTop, viewportHeight },
    domRefs,
    editorState,
    floatingWidget,
    pwa,
    getMotionConfig: windowInteractions.getMotionConfig,
    getSidebarMotionConfig: windowInteractions.getSidebarMotionConfig,
    editorCore,
    services,
    getMarked,
  };
}

export type WorkspaceContextValue = ReturnType<typeof useAppBootstrap>;
