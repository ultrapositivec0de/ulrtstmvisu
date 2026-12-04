import React, { useEffect } from 'react';
import { Edit3, Globe } from 'lucide-react';
import { useDeviceStore } from '../../store/deviceStore';
import { cn } from '../../lib/utils';
import { useEditorStore } from '../../store';
import { useAppUIStore } from '../../stores/useAppUIStore';
import { useModalStore } from '../../stores/useModalStore';
import { HeaderMobileFormatMenu } from './HeaderMobileFormatMenu';
import { HeaderFormattingToolbar } from './HeaderFormattingToolbar';
import { HeaderNotificationsPopover } from './HeaderNotificationsPopover';
import { HeaderRightActions } from './HeaderRightActions';

export interface HeaderProps {
  setIsSMenuOpen?: (open: boolean) => void;
  visualStyle: 'standard' | 'neon';
  activeView?: string;
  setActiveView?: (view: any) => void;
  editorMode: string;
  toolsMap?: Record<string, { label: string | React.ReactNode; action: (e?: React.MouseEvent) => void }>;
  // Format actions & states
  fmt: (prefix: string, suffix?: string) => void;
  fmtLine: (prefix: string) => void;
  handleIndent: (dir: 'in' | 'out') => void;
  handleLink: () => void;
  importTable: () => void;
  saveDraft: () => void;
  downloadFile: () => void;
  insertAtCursor: (text: string, selectionMode?: 'end' | 'select') => void;
  activeFormats?: any;
  // Collections & Drafts
  templates: any[];
  mentions: any[];
  queue: any[];
  setPubTitle: (t: string) => void;
  setPubTags: (t: string) => void;
  setCurrentDraftId: (id: string | null) => void;
  // Notifications
  notifEnabled: boolean;
  setNotifEnabled: (enabled: boolean) => void;
  visibleNotifications: any[];
  showNotificationList: boolean;
  setShowNotificationList: (show: boolean) => void;
  markAllAsRead: () => void;
  setTargetReaderPost: (post: any) => void;
  // Language & Theme
  lang: string;
  setLang: (lang: string) => void;
  showLangMenu: boolean;
  setShowLangMenu: (show: boolean) => void;
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
  setThemeColor?: (color: string) => void;
  performanceMode: boolean;
  // Mobile Tools
  showMobileToolsOpen: boolean;
  setShowMobileToolsOpen: (open: boolean) => void;
  showMobileTools1: boolean;
  setShowMobileTools1: (open: boolean) => void;
  showMobileTools2: boolean;
  setShowMobileTools2: (open: boolean) => void;
  // App & Editor Refs / Helpers
  setActiveModal?: (modal: any) => void;
  setSettingsTab?: (tab: any) => void;
  isPwaInstalled: boolean;
  handleInstallPwa: () => void;
  getMotionConfig: () => any;
  editorRef: React.RefObject<any>;
  wysiwygRef: React.RefObject<any>;
  isSyncingRef: React.MutableRefObject<boolean>;
  getMarked: () => any;
  setContent?: (content: string) => void;
  confirmDialog: (options: any) => Promise<boolean>;
  updateWysiwygEmptyStatus: (ref: any) => void;
  isTauriEnv: () => boolean;
  isNeutralinoEnv: () => boolean;
  editingPermlink?: string | null;
  setEditingPermlink?: (p: string | null) => void;
  setEditingOriginalTitle?: (t: string | null) => void;
  setIsPubTitleManuallyEdited?: (v: boolean) => void;
  setAllowTitleChangeInEdit?: (v: boolean) => void;
  setBeneficiaries?: (b: any[]) => void;
  notify?: (msg: string, type?: any) => void;
  t: (key: any) => string;
}

export const Header: React.FC<HeaderProps> = (props) => {
  const storeActiveView = useAppUIStore(s => s.activeView);
  const storeSetActiveView = useAppUIStore(s => s.setActiveView);
  const storeSetSettingsTab = useAppUIStore(s => s.setSettingsTab);
  const storeActiveFormats = useEditorStore(s => s.activeFormats);
  const storeSetContent = useEditorStore(s => s.setContent);
  const storeSetActiveModal = useModalStore(s => s.setActiveModal);
  const storeSetIsSMenuOpen = useModalStore(s => s.setIsSMenuOpen);

  const {
    setIsSMenuOpen = storeSetIsSMenuOpen,
    visualStyle,
    activeView = storeActiveView,
    setActiveView = storeSetActiveView,
    editorMode,
    fmt,
    fmtLine,
    handleIndent,
    handleLink,
    importTable,
    saveDraft,
    downloadFile,
    activeFormats = storeActiveFormats,
    setPubTitle,
    setPubTags,
    setCurrentDraftId,
    notifEnabled,
    setNotifEnabled,
    visibleNotifications,
    showNotificationList,
    setShowNotificationList,
    markAllAsRead,
    setTargetReaderPost,
    lang,
    setLang,
    showLangMenu,
    setShowLangMenu,
    isDarkMode,
    setIsDarkMode,
    setThemeColor,
    performanceMode,
    showMobileToolsOpen,
    setShowMobileToolsOpen,
    showMobileTools1,
    setShowMobileTools1,
    showMobileTools2,
    setShowMobileTools2,
    setActiveModal = storeSetActiveModal,
    setSettingsTab = storeSetSettingsTab,
    isPwaInstalled,
    handleInstallPwa,
    getMotionConfig,
    editorRef,
    wysiwygRef,
    isSyncingRef,
    getMarked,
    setContent = storeSetContent,
    confirmDialog,
    updateWysiwygEmptyStatus,
    isTauriEnv,
    isNeutralinoEnv,
    toolsMap,
    editingPermlink,
    setEditingPermlink,
    setEditingOriginalTitle,
    setIsPubTitleManuallyEdited,
    setAllowTitleChangeInEdit,
    setBeneficiaries,
    notify,
    t
  } = props;

  const fallbackToolsMap: Record<string, { label: string | React.ReactNode; action: (e?: React.MouseEvent) => void }> = {
    'B': { label: 'B', action: () => fmt('**') },
    'I': { label: 'I', action: () => fmt('*') },
    'S': { label: '~~', action: () => fmt('~~') },
    'sub': { label: 'sub', action: () => fmt('<sub>', '</sub>') },
    'sup': { label: 'sup', action: () => fmt('<sup>', '</sup>') },
    'code': { label: '</>', action: () => fmt('`') },
    'H1': { label: 'H1', action: () => fmtLine('# ') },
    'H2': { label: 'H2', action: () => fmtLine('## ') },
    'H3': { label: 'H3', action: () => fmtLine('### ') },
    'Quote': { label: '""', action: () => fmtLine('> ') },
    'List': { label: '• List', action: () => fmtLine('- ') },
    'Num': { label: '1. List', action: () => fmtLine('1. ') },
    'Link': { label: 'Link', action: handleLink },
    'Table': { label: 'Table', action: importTable },
    'table': { label: 'Table', action: importTable },
    'indent': { label: 'Tab →', action: () => handleIndent('in') },
    'outdent': { label: '← ShiftTab', action: () => handleIndent('out') }
  };

  const TOOLS_MAP = toolsMap || fallbackToolsMap;
  const isMobileLayout = useDeviceStore(s => s.isMobileLayout);
  const isHeaderCompact = useDeviceStore(s => s.isHeaderCompact);

  // Close open header dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (!target.closest('.mobile-tools-container')) {
        setShowMobileTools1(false);
        setShowMobileTools2(false);
        setShowMobileToolsOpen(false);
      }
      if (!target.closest('.notification-container')) {
        setShowNotificationList(false);
      }
      if (!target.closest('.lang-menu-container')) {
        setShowLangMenu(false);
      }
    };
    document.addEventListener('pointerdown', handleClickOutside);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
    };
  }, [setShowMobileTools1, setShowMobileTools2, setShowMobileToolsOpen, setShowNotificationList, setShowLangMenu]);

  return (
    <header
      id="main-header"
      className="border-b border-token surface-sidebar flex items-center justify-between px-1.5 sm:px-4 z-[200] relative shrink-0 transition-[min-height] duration-150 gap-1 sm:gap-2"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        minHeight: 'calc(var(--header-height, 3.5rem) + env(safe-area-inset-top, 0px))',
        paddingLeft: 'max(0.375rem, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(0.375rem, env(safe-area-inset-right, 0px))'
      }}
    >
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            id="header-logo-button"
            onClick={() => {
              setIsSMenuOpen?.(true);
              storeSetIsSMenuOpen(true);
            }}
            className="w-7 h-7 min-[400px]:w-8 min-[400px]:h-8 sm:w-9 sm:h-9 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-lg sm:rounded-xl flex items-center justify-center text-on-accent font-black shrink-0 shadow-lg shadow-cyan-500/20 hover:scale-105 active:scale-95 transition-all text-sm min-[400px]:text-base sm:text-xl"
          >
            <span className={cn("logo-s", visualStyle === 'neon' && "neon-icon-glow")}>S</span>
          </button>
          <div className="flex flex-col">
            <span className={cn("font-black text-xs sm:text-base xl:text-lg hidden lg:inline-block tracking-tighter leading-none shrink-0 italic", visualStyle === 'neon' && "neon-icon-glow")}>Steem<span className="text-cyan-400">Editor</span></span>
            <span className="text-[7px] sm:text-[9px] font-bold text-muted-token tracking-widest uppercase hidden 2xl:block">Professional Pro</span>
          </div>
        </div>

        <div className="h-6 w-px bg-[var(--border-color)] mx-0.5 hidden xl:block shrink-0" />

        {/* View Toggler */}
        <div className="flex surface-card p-0.5 rounded-lg border border-token shrink-0">
          <button
            id="view-toggle-editor"
            onClick={() => setActiveView('editor')}
            className={cn(
              "px-1.5 min-[400px]:px-2 sm:px-3 py-1 text-[10px] font-bold rounded transition-colors flex items-center gap-1 sm:gap-1.5",
              activeView === 'editor' ? "bg-cyan-600 text-on-accent shadow-none neon-tab-glow" : "text-muted-token hover:text-primary"
            )}
            title={t('editor')}
          >
            <Edit3 className={cn("shrink-0", visualStyle === 'neon' && "neon-icon-glow")} style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }} />
            <span className="hidden sm:inline">{t('editor')}</span>
          </button>
          <button
            id="view-toggle-reader"
            data-tour="reader-profile"
            onClick={() => {
              setActiveView('reader');
              markAllAsRead();
            }}
            className={cn(
              "px-1.5 min-[400px]:px-2 sm:px-3 py-1 text-[10px] font-bold rounded transition-colors flex items-center gap-1 sm:gap-1.5 relative",
              activeView === 'reader' ? "bg-cyan-600 text-on-accent shadow-none neon-tab-glow" : "text-muted-token hover:text-primary"
            )}
            title={t('reader')}
          >
            <Globe className={cn("shrink-0", visualStyle === 'neon' && "neon-icon-glow")} style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }} />
            <span className="hidden sm:inline">{t('reader')}</span>
          </button>
        </div>

        {activeView === 'editor' && (
          <HeaderMobileFormatMenu
            isHeaderCompact={isHeaderCompact}
            showMobileToolsOpen={showMobileToolsOpen}
            setShowMobileToolsOpen={setShowMobileToolsOpen}
            setShowMobileTools1={setShowMobileTools1}
            setShowMobileTools2={setShowMobileTools2}
            setShowNotificationList={setShowNotificationList}
            setShowLangMenu={setShowLangMenu}
            TOOLS_MAP={TOOLS_MAP}
            activeFormats={activeFormats}
            t={t}
          />
        )}
      </div>

      {activeView === 'editor' && (
        <HeaderFormattingToolbar
          isHeaderCompact={isHeaderCompact}
          TOOLS_MAP={TOOLS_MAP}
          activeFormats={activeFormats}
          t={t}
        />
      )}

      <div className="h-6 w-px bg-[var(--border-color)] mx-1 hidden xl:block shrink-0" />

      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 ml-auto">
        <HeaderNotificationsPopover
          notifEnabled={notifEnabled}
          setNotifEnabled={setNotifEnabled}
          visibleNotifications={visibleNotifications}
          showNotificationList={showNotificationList}
          setShowNotificationList={setShowNotificationList}
          markAllAsRead={markAllAsRead}
          setActiveView={setActiveView}
          setTargetReaderPost={setTargetReaderPost}
          setShowMobileToolsOpen={setShowMobileToolsOpen}
          setShowMobileTools1={setShowMobileTools1}
          setShowMobileTools2={setShowMobileTools2}
          setShowLangMenu={setShowLangMenu}
          getMotionConfig={getMotionConfig}
          t={t}
        />

        <HeaderRightActions
          isHeaderCompact={isHeaderCompact}
          isMobileLayout={isMobileLayout}
          activeView={activeView}
          editorMode={editorMode}
          lang={lang}
          setLang={setLang}
          showLangMenu={showLangMenu}
          setShowLangMenu={setShowLangMenu}
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
          setThemeColor={setThemeColor}
          performanceMode={performanceMode}
          showMobileTools1={showMobileTools1}
          setShowMobileTools1={setShowMobileTools1}
          showMobileTools2={showMobileTools2}
          setShowMobileTools2={setShowMobileTools2}
          setShowMobileToolsOpen={setShowMobileToolsOpen}
          setShowNotificationList={setShowNotificationList}
          setActiveModal={setActiveModal}
          setSettingsTab={setSettingsTab}
          downloadFile={downloadFile}
          saveDraft={saveDraft}
          isPwaInstalled={isPwaInstalled}
          handleInstallPwa={handleInstallPwa}
          isTauriEnv={isTauriEnv}
          isNeutralinoEnv={isNeutralinoEnv}
          editorRef={editorRef}
          wysiwygRef={wysiwygRef}
          isSyncingRef={isSyncingRef}
          getMarked={getMarked}
          setContent={setContent}
          setPubTitle={setPubTitle}
          setPubTags={setPubTags}
          setCurrentDraftId={setCurrentDraftId}
          confirmDialog={confirmDialog}
          updateWysiwygEmptyStatus={updateWysiwygEmptyStatus}
          editingPermlink={editingPermlink}
          setEditingPermlink={setEditingPermlink}
          setEditingOriginalTitle={setEditingOriginalTitle}
          setIsPubTitleManuallyEdited={setIsPubTitleManuallyEdited}
          setAllowTitleChangeInEdit={setAllowTitleChangeInEdit}
          setBeneficiaries={setBeneficiaries}
          notify={notify}
          t={t}
        />
      </div>
    </header>
  );
};
