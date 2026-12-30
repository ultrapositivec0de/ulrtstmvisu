import React from 'react';
import { Download, Settings, Rocket } from 'lucide-react';
import { cn } from '../../lib/utils';
import { IconButton } from '../common/IconButton';
import { ShieldUserIcon } from '../common/ShieldUserIcon';
import { loadKeysModal, loadSettingsModal, loadPublishModal } from '../modals/modalLoaders';
import { HeaderThemeAndLangMenus } from './HeaderThemeAndLangMenus';
import { HeaderDocumentToolsMenus } from './HeaderDocumentToolsMenus';
import type { ModalType } from '../../store/modalStore';
import type { SettingsTab } from '../../store/appUIStore';
import type { TranslationKey } from '../../locales';
import type { Beneficiary } from '../../types';

interface HeaderRightActionsProps {
  isHeaderCompact: boolean;
  isMobileLayout: boolean;
  activeView: string;
  editorMode: string;
  lang: string;
  setLang: (lang: string) => void;
  showLangMenu: boolean;
  setShowLangMenu: (show: boolean) => void;
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
  setThemeColor?: (color: string) => void;
  performanceMode: boolean;
  showMobileTools1: boolean;
  setShowMobileTools1: (open: boolean) => void;
  showMobileTools2: boolean;
  setShowMobileTools2: (open: boolean) => void;
  setShowMobileToolsOpen: (open: boolean) => void;
  setShowNotificationList: (show: boolean) => void;
  setActiveModal: (modal: ModalType) => void;
  setSettingsTab: (tab: SettingsTab | ((prev: SettingsTab) => SettingsTab)) => void;
  downloadFile: () => void;
  saveDraft: () => void;
  isPwaInstalled: boolean;
  handleInstallPwa: () => void;
  isTauriEnv: () => boolean;
  isNeutralinoEnv: () => boolean;
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  isSyncingRef: React.MutableRefObject<boolean>;
  getMarked: () => { parse: (src: string) => Promise<string> | string } | null;
  setContent: (content: string) => void;
  setPubTitle: (t: string) => void;
  setPubTags: (t: string) => void;
  setCurrentDraftId: (id: string | null) => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  updateWysiwygEmptyStatus: (el?: HTMLDivElement | null) => void;
  editingPermlink?: string | null;
  setEditingPermlink?: (p: string | null) => void;
  setEditingOriginalTitle?: (t: string | null) => void;
  setIsPubTitleManuallyEdited?: (v: boolean) => void;
  setAllowTitleChangeInEdit?: (v: boolean) => void;
  setBeneficiaries?: (b: Beneficiary[]) => void;
  notify?: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: TranslationKey) => string;
}

export const HeaderRightActions: React.FC<HeaderRightActionsProps> = ({
  isHeaderCompact,
  isMobileLayout,
  activeView,
  editorMode,
  lang,
  setLang,
  showLangMenu,
  setShowLangMenu,
  isDarkMode,
  setIsDarkMode,
  setThemeColor,
  performanceMode,
  showMobileTools1,
  setShowMobileTools1,
  showMobileTools2,
  setShowMobileTools2,
  setShowMobileToolsOpen,
  setShowNotificationList,
  setActiveModal,
  setSettingsTab,
  downloadFile,
  saveDraft,
  isPwaInstalled,
  handleInstallPwa,
  isTauriEnv,
  isNeutralinoEnv,
  editorRef,
  wysiwygRef,
  isSyncingRef,
  getMarked,
  setContent,
  setPubTitle,
  setPubTags,
  setCurrentDraftId,
  confirmDialog,
  updateWysiwygEmptyStatus,
  editingPermlink,
  setEditingPermlink,
  setEditingOriginalTitle,
  setIsPubTitleManuallyEdited,
  setAllowTitleChangeInEdit,
  setBeneficiaries,
  notify,
  t,
}) => {
  return (
    <>
      <div className="h-4 w-px bg-[var(--border-color)] hidden min-[400px]:block shrink-0" />

      <HeaderThemeAndLangMenus
        lang={lang}
        setLang={setLang}
        showLangMenu={showLangMenu}
        setShowLangMenu={setShowLangMenu}
        isDarkMode={isDarkMode}
        setIsDarkMode={setIsDarkMode}
        setThemeColor={setThemeColor}
        performanceMode={performanceMode}
        setShowMobileTools1={setShowMobileTools1}
        setShowMobileTools2={setShowMobileTools2}
        setShowMobileToolsOpen={setShowMobileToolsOpen}
        setShowNotificationList={setShowNotificationList}
        setActiveModal={setActiveModal}
        setSettingsTab={setSettingsTab}
        t={t}
      />

      <HeaderDocumentToolsMenus
        isHeaderCompact={isHeaderCompact}
        editorMode={editorMode}
        showMobileTools1={showMobileTools1}
        setShowMobileTools1={setShowMobileTools1}
        showMobileTools2={showMobileTools2}
        setShowMobileTools2={setShowMobileTools2}
        setShowMobileToolsOpen={setShowMobileToolsOpen}
        setShowNotificationList={setShowNotificationList}
        setShowLangMenu={setShowLangMenu}
        setActiveModal={setActiveModal}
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

      <div className="h-6 w-px bg-[var(--border-color)] mx-0.5 hidden min-[400px]:block shrink-0" />

      <div className="flex items-center gap-0.5 sm:gap-1 bg-[var(--bg-card)]/30 p-0.5 sm:p-1 rounded-xl border border-subtle-token shrink-0">
        {!isPwaInstalled && !isTauriEnv() && !isNeutralinoEnv() && (
          <IconButton
            icon={Download}
            onClick={handleInstallPwa}
            title={t('installApp')}
            className={cn(
              'shrink-0 size-8 text-cyan-400 bg-[rgb(var(--accent-color)/0.12)] border border-[rgb(var(--accent-color)/0.35)] hover:bg-[rgb(var(--accent-color)/0.2)] active:scale-95 transition-transform',
              isHeaderCompact ? 'hidden' : 'flex',
            )}
          />
        )}
        <IconButton
          icon={ShieldUserIcon}
          onPointerEnter={() => { void loadKeysModal(); }}
          onPointerDown={() => { void loadKeysModal(); }}
          onFocus={() => { void loadKeysModal(); }}
          onClick={() => setActiveModal('keys')}
          title={t('keys')}
          className="shrink-0 max-[399px]:!min-w-7 max-[399px]:!min-h-7 max-[399px]:size-7 size-8 flex"
        />
        <IconButton
          icon={Settings}
          onPointerEnter={() => { void loadSettingsModal(); }}
          onPointerDown={() => { void loadSettingsModal(); }}
          onFocus={() => { void loadSettingsModal(); }}
          onClick={() => { setSettingsTab('general'); setActiveModal('settings'); }}
          title={t('settings')}
          className={cn('shrink-0 size-8', isMobileLayout ? 'hidden' : 'flex')}
        />

        {activeView === 'editor' && (
          <IconButton
            data-tour="publish-preflight"
            icon={Rocket}
            onPointerEnter={() => { void loadPublishModal(); }}
            onPointerDown={() => { void loadPublishModal(); }}
            onFocus={() => { void loadPublishModal(); }}
            onClick={() => setActiveModal('publish')}
            title={t('publish')}
            className={cn(
              'shrink-0 max-[399px]:!min-w-7 max-[399px]:!min-h-7 max-[399px]:size-7 size-8 bg-cyan-600 text-on-accent hover:bg-cyan-500 border border-cyan-500/30 transition-all',
              performanceMode ? 'shadow-none' : 'shadow-lg shadow-cyan-500/30 hover:scale-105 active:scale-95',
            )}
          />
        )}
      </div>
    </>
  );
};
