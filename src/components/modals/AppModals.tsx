import React, { useEffect, useRef } from 'react';
import { AnimatePresence } from 'motion/react';
import { useModalStore } from '../../store/modalStore';
import { useAppUIStore } from '../../store/appUIStore';
import { useAuthSessionStore } from '../../store/authSessionStore';
import { usePublishStore } from '../../store/publishStore';
import { useFeedbackStore } from '../../store/feedbackStore';
import { useNotificationsStore } from '../../store/notificationsStore';
import { useUiOverlayStore } from '../../store/uiOverlayStore';
import { useEditorStore } from '../../store';
import { useTranslation } from '../../hooks/useTranslation';
import { ModalSuspenseBoundary } from './ModalSuspenseBoundary';
import { SecondaryModalsSection } from './SecondaryModalsSection';
import { PwaFloatingBanner } from './PwaFloatingBanner';
import {
  loadUnlockPinModal,
  loadKeysModal,
  loadPublishModal,
  loadSettingsModal,
  scheduleFrequentModalPreload,
} from './modalLoaders';

const UnlockPinModal = React.lazy(loadUnlockPinModal);
const KeysModal = React.lazy(loadKeysModal);
const PublishModal = React.lazy(loadPublishModal);
const SettingsModal = React.lazy(loadSettingsModal);

export interface AppModalsProps {
  // Vault secrets & API keys (kept out of global UI stores)
  vaultPin: string;
  setVaultPin: (pin: string) => void;
  initVault: (pin?: string) => any;
  pexelsApiKey: string | null;
  setPexelsApiKey: (k: string | null) => void;
  pixabayApiKey: string | null;
  setPixabayApiKey: (k: string | null) => void;
  unsplashAccessKey: string | null;
  setUnsplashAccessKey: (k: string | null) => void;

  // Performance
  performanceMode: boolean;
  setPerformanceMode: (p: boolean) => void;

  // Publishing & Post Settings
  rewardType: any;
  setRewardType: (r: any) => void;
  removeTitleLine: boolean;
  setRemoveTitleLine: (r: boolean) => void;
  beneficiaries: any[];
  setBeneficiaries: (b: any[]) => void;
  benName: any;
  setBenName: (n: any) => void;
  benWeight: any;
  setBenWeight: (w: any) => void;
  showAdvancedPublish: boolean;
  setShowAdvancedPublish: (s: boolean) => void;
  scheduledTime: string;
  setScheduledTime: (t: string) => void;
  setScheduleReason?: (reason: 'manual' | 'rc_recovery') => void;
  mentions: any[];
  extractMentions: (text: string) => string[];
  addToQueue: () => void;
  handlePublish: () => void;
  tagGroups: any[];
  setTagGroups: (tg: any) => void;
  editingPermlink?: string | null;
  setEditingPermlink?: (p: string | null) => void;
  editingOriginalTitle?: string | null;
  setEditingOriginalTitle?: (t: string | null) => void;
  isPubTitleManuallyEdited?: boolean;
  setIsPubTitleManuallyEdited?: (v: boolean) => void;
  allowTitleChangeInEdit?: boolean;
  setAllowTitleChangeInEdit?: (v: boolean) => void;

  // Templates, Drafts, Split, Mentions
  templates: any[];
  setTemplates: (t: any) => void;
  insertAtCursor: (text: string, selectionMode?: 'end' | 'select') => void;
  toggleTag: (tag: string) => void;
  splitWords: number;
  setSplitWords: (w: number) => void;
  handleSplitPost: () => void;
  currentDraftId: string | null;
  setCurrentDraftId: (id: string | null) => void;
  editorMode: string;
  wysiwygRef: React.RefObject<any>;
  isSyncingRef: React.MutableRefObject<boolean>;
  getMarked: () => any;
  exportBackup: () => void;
  importBackup: (e: any) => void;
  drafts: any[];
  deleteDraft: (id: string) => void;
  toggleDraftStatus: (id: string) => void;
  setMentions: (m: any) => void;
  newMention: string;
  setNewMention: (n: string) => void;
  addMention: () => void;

  // Theme & Appearance
  themeColor: string;
  setThemeColor: (color: string) => void;
  activeAssortment: any[];
  editorFont: string;
  setEditorFont: (font: string) => void;
  fontOptions: any[];
  beautifyEnabled: boolean;
  setBeautifyEnabled: (b: boolean) => void;
  isDarkMode: boolean;
  setIsDarkMode: (dark: boolean) => void;
  visualStyle: any;
  setVisualStyle: any;
  neonTextColored: boolean;
  setNeonTextColored: (n: boolean) => void;
  editorFontSize: number;
  setEditorFontSize: (s: number) => void;
  toolbarIconSize: number;
  setToolbarIconSize: (s: number) => void;
  uiScalePreset?: any;
  setUiScalePreset?: (preset: any) => void;
  applyUiScalePreset?: (preset: any) => void;
  headerIconSize?: number;
  setHeaderIconSize?: (size: number) => void;
  headerHeight?: number;
  setHeaderHeight?: (height: number) => void;
  headerHeightAuto?: boolean;
  setHeaderHeightAuto?: (auto: boolean) => void;
  galleryIconSize?: number;
  setGalleryIconSize?: (size: number) => void;
  wysiwygSpacing: number;
  setWysiwygSpacing: (s: number) => void;
  syncScrollEnabled: boolean;
  setSyncScrollEnabled: (s: boolean) => void;
  showAdvancedSettings: boolean;
  setShowAdvancedSettings: (s: boolean) => void;

  // Gallery, Cache & Platform
  isTrafficOptimized: boolean;
  setIsTrafficOptimized: (opt: boolean) => void;
  imageInsertFormat: any;
  setImageInsertFormat: (f: any) => void;
  pexelsSettings: any;
  setPexelsSettings: (s: any) => void;
  images: any[];
  handleClearCache: (selection?: any, nativePaths?: string[]) => Promise<boolean> | void;
  isTauriEnv: () => boolean;
  isNeutralinoEnv: () => boolean;
  handleInstallPwa: () => void;

  // About, Queue & Table Import
  appAgent: string;
  setAppAgent: (agent: string) => void;
  appChangelog: any[];
  getChangelogText: () => string;
  queue: any[];
  setQueue: (q: any) => void;
  publishFromQueue: (item: any) => void;
  removeFromQueue?: (id: string) => Promise<void> | void;
  rescheduleQueueItem?: (id: string, nextScheduledAt: number | null, reason?: 'manual' | 'rc_recovery') => Promise<void> | void;
  awaitingVaultIds?: string[];
  tableImportText: string;
  setTableImportText: (t: string) => void;
  tableImportFormat: any;
  setTableImportFormat: (f: any) => void;
  processTableImport: () => void;
}

const PublishModalBridge: React.FC<{ props: AppModalsProps }> = ({ props }) => {
  const { t, lang } = useTranslation();
  const contentForPublish = useEditorStore((s) => s.content);
  const setActiveModal = useModalStore((s) => s.setActiveModal);

  const authType = useAuthSessionStore((s) => s.authType);
  const setAuthType = useAuthSessionStore((s) => s.setAuthType);
  const username = useAuthSessionStore((s) => s.username);
  const setUsername = useAuthSessionStore((s) => s.setUsername);
  const isVaultInitialized = useAuthSessionStore((s) => s.isVaultInitialized);
  const isUnlocked = useAuthSessionStore((s) => s.isUnlocked);
  const vaultAccounts = useAuthSessionStore((s) => s.vaultAccounts);
  const selectedVaultUser = useAuthSessionStore((s) => s.selectedVaultUser);
  const setSelectedVaultUser = useAuthSessionStore((s) => s.setSelectedVaultUser);

  const pubTitle = usePublishStore((s) => s.pubTitle);
  const setPubTitle = usePublishStore((s) => s.setPubTitle);
  const pubTags = usePublishStore((s) => s.pubTags);
  const setPubTags = usePublishStore((s) => s.setPubTags);
  const quickTags = usePublishStore((s) => s.quickTags);
  const setQuickTags = usePublishStore((s) => s.setQuickTags);
  const pinTag = usePublishStore((s) => s.pinTag);

  const pubLog = useFeedbackStore((s) => s.pubLog);
  const setPubLog = useFeedbackStore((s) => s.setPubLog);
  const notify = useFeedbackStore((s) => s.notify);
  const promptDialog = useFeedbackStore((s) => s.promptDialog);

  return (
    <PublishModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      lang={lang}
      authType={authType}
      setAuthType={setAuthType}
      username={username}
      setUsername={setUsername}
      isVaultInitialized={isVaultInitialized}
      isUnlocked={isUnlocked}
      vaultAccounts={vaultAccounts}
      selectedVaultUser={selectedVaultUser}
      setSelectedVaultUser={setSelectedVaultUser}
      vaultPin={props.vaultPin}
      setVaultPin={props.setVaultPin}
      initVault={props.initVault}
      pubTitle={pubTitle}
      setPubTitle={setPubTitle}
      pubTags={pubTags}
      setPubTags={setPubTags}
      rewardType={props.rewardType}
      setRewardType={props.setRewardType}
      removeTitleLine={props.removeTitleLine}
      setRemoveTitleLine={props.setRemoveTitleLine}
      beneficiaries={props.beneficiaries}
      setBeneficiaries={props.setBeneficiaries}
      benName={props.benName}
      setBenName={props.setBenName}
      benWeight={props.benWeight}
      setBenWeight={props.setBenWeight}
      showAdvancedPublish={props.showAdvancedPublish}
      setShowAdvancedPublish={props.setShowAdvancedPublish}
      scheduledTime={props.scheduledTime}
      setScheduledTime={props.setScheduledTime}
      setScheduleReason={props.setScheduleReason}
      contentForPublish={contentForPublish}
      mentions={props.mentions}
      extractMentions={props.extractMentions}
      performanceMode={props.performanceMode}
      addToQueue={props.addToQueue}
      pubLog={pubLog}
      setPubLog={setPubLog}
      handlePublish={props.handlePublish}
      setActiveModal={setActiveModal}
      tagGroups={props.tagGroups}
      notify={notify}
      promptDialog={promptDialog}
      quickTags={quickTags}
      setQuickTags={setQuickTags}
      pinTag={pinTag}
      editingPermlink={props.editingPermlink}
      setEditingPermlink={props.setEditingPermlink}
      editingOriginalTitle={props.editingOriginalTitle}
      setEditingOriginalTitle={props.setEditingOriginalTitle}
      setIsPubTitleManuallyEdited={props.setIsPubTitleManuallyEdited}
      allowTitleChangeInEdit={props.allowTitleChangeInEdit}
      setAllowTitleChangeInEdit={props.setAllowTitleChangeInEdit}
      t={t}
    />
  );
};

export const AppModals: React.FC<AppModalsProps> = React.memo((props) => {
  const { t, lang, setLang } = useTranslation();
  const activeModal = useModalStore((s) => s.activeModal);
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const settingsTab = useAppUIStore((s) => s.settingsTab);
  const setSettingsTab = useAppUIStore((s) => s.setSettingsTab);

  const authType = useAuthSessionStore((s) => s.authType);
  const setAuthType = useAuthSessionStore((s) => s.setAuthType);
  const username = useAuthSessionStore((s) => s.username);
  const setUsername = useAuthSessionStore((s) => s.setUsername);
  const selectedVaultUser = useAuthSessionStore((s) => s.selectedVaultUser);
  const setSelectedVaultUser = useAuthSessionStore((s) => s.setSelectedVaultUser);
  const keychainAccounts = useAuthSessionStore((s) => s.keychainAccounts);
  const addKeychainAccount = useAuthSessionStore((s) => s.addKeychainAccount);
  const removeKeychainAccount = useAuthSessionStore((s) => s.removeKeychainAccount);
  const switchIdentity = useAuthSessionStore((s) => s.switchIdentity);
  const isVaultInitialized = useAuthSessionStore((s) => s.isVaultInitialized);
  const isUnlocked = useAuthSessionStore((s) => s.isUnlocked);
  const vaultAccounts = useAuthSessionStore((s) => s.vaultAccounts);

  const notify = useFeedbackStore((s) => s.notify);
  const confirmDialog = useFeedbackStore((s) => s.confirmDialog);
  const promptDialog = useFeedbackStore((s) => s.promptDialog);

  const widgetPos = useUiOverlayStore((s) => s.widgetPos);
  const setWidgetPos = useUiOverlayStore((s) => s.setWidgetPos);

  const isPwaInstalled = useNotificationsStore((s) => s.isPwaInstalled);
  const deferredPrompt = useNotificationsStore((s) => s.deferredPrompt);
  const setShowPwaInstructionsModal = useNotificationsStore((s) => s.setShowPwaInstructionsModal);

  const lastActiveModalRef = useRef<string | null>(null);
  useEffect(() => {
    if (activeModal) {
      if (activeModal !== 'tagPresets' && activeModal !== 'tagGroups' && activeModal !== 'keys') {
        lastActiveModalRef.current = activeModal;
      }
    } else {
      lastActiveModalRef.current = null;
    }
  }, [activeModal]);

  useEffect(() => {
    return scheduleFrequentModalPreload();
  }, []);

  return (
    <>
      <AnimatePresence>
        {activeModal === 'unlock-pin' && (
          <ModalSuspenseBoundary key="modal-unlock-pin" ariaLabel={t('loadingModal')}>
            <UnlockPinModal
              isOpen={true}
              onClose={() => setActiveModal(null)}
              vaultPin={props.vaultPin}
              setVaultPin={props.setVaultPin}
              initVault={props.initVault}
              notify={notify}
              t={t}
            />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'keys' && (
          <ModalSuspenseBoundary key="modal-keys" ariaLabel={t('loadingModal')}>
            <KeysModal
              isOpen={true}
              onClose={() => setActiveModal(lastActiveModalRef.current === 'publish' ? 'publish' : null)}
              username={username}
              setUsername={setUsername}
              authType={authType}
              setAuthType={setAuthType}
              selectedVaultUser={selectedVaultUser}
              setSelectedVaultUser={setSelectedVaultUser}
              keychainAccounts={keychainAccounts}
              addKeychainAccount={addKeychainAccount}
              removeKeychainAccount={removeKeychainAccount}
              switchIdentity={switchIdentity}
              isVaultInitialized={isVaultInitialized}
              isUnlocked={isUnlocked}
              vaultAccounts={vaultAccounts}
              vaultPin={props.vaultPin}
              setVaultPin={props.setVaultPin}
              initVault={props.initVault}
              pexelsApiKey={props.pexelsApiKey}
              setPexelsApiKey={props.setPexelsApiKey}
              pixabayApiKey={props.pixabayApiKey}
              setPixabayApiKey={props.setPixabayApiKey}
              unsplashAccessKey={props.unsplashAccessKey}
              setUnsplashAccessKey={props.setUnsplashAccessKey}
              performanceMode={props.performanceMode}
              setPerformanceMode={props.setPerformanceMode}
              notify={notify}
              confirmDialog={confirmDialog}
              promptDialog={promptDialog}
              t={t}
            />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'publish' && (
          <ModalSuspenseBoundary key="modal-publish" ariaLabel={t('loadingModal')}>
            <PublishModalBridge props={props} />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'settings' && (
          <ModalSuspenseBoundary key="modal-settings" ariaLabel={t('loadingModal')}>
            <SettingsModal
              isOpen={true}
              onClose={() => setActiveModal(null)}
              settingsTab={settingsTab}
              setSettingsTab={setSettingsTab}
              lang={lang}
              setLang={setLang}
              themeColor={props.themeColor}
              setThemeColor={props.setThemeColor}
              visualStyle={props.visualStyle}
              setVisualStyle={props.setVisualStyle}
              isDarkMode={props.isDarkMode}
              neonTextColored={props.neonTextColored}
              setNeonTextColored={props.setNeonTextColored}
              editorFont={props.editorFont}
              setEditorFont={props.setEditorFont}
              editorFontSize={props.editorFontSize}
              setEditorFontSize={props.setEditorFontSize}
              toolbarIconSize={props.toolbarIconSize}
              setToolbarIconSize={props.setToolbarIconSize}
              uiScalePreset={props.uiScalePreset}
              setUiScalePreset={props.setUiScalePreset}
              applyUiScalePreset={props.applyUiScalePreset}
              headerIconSize={props.headerIconSize}
              setHeaderIconSize={props.setHeaderIconSize}
              headerHeight={props.headerHeight}
              setHeaderHeight={props.setHeaderHeight}
              headerHeightAuto={props.headerHeightAuto}
              setHeaderHeightAuto={props.setHeaderHeightAuto}
              galleryIconSize={props.galleryIconSize}
              setGalleryIconSize={props.setGalleryIconSize}
              wysiwygSpacing={props.wysiwygSpacing}
              setWysiwygSpacing={props.setWysiwygSpacing}
              widgetPos={widgetPos}
              setWidgetPos={setWidgetPos}
              isTrafficOptimized={props.isTrafficOptimized}
              setIsTrafficOptimized={props.setIsTrafficOptimized}
              syncScrollEnabled={props.syncScrollEnabled}
              setSyncScrollEnabled={props.setSyncScrollEnabled}
              performanceMode={props.performanceMode}
              setPerformanceMode={props.setPerformanceMode}
              showAdvancedSettings={props.showAdvancedSettings}
              setShowAdvancedSettings={props.setShowAdvancedSettings}
              appAgent={props.appAgent}
              setAppAgent={props.setAppAgent}
              imageInsertFormat={props.imageInsertFormat}
              setImageInsertFormat={props.setImageInsertFormat}
              unsplashAccessKey={props.unsplashAccessKey}
              setUnsplashAccessKey={props.setUnsplashAccessKey}
              pixabayApiKey={props.pixabayApiKey}
              setPixabayApiKey={props.setPixabayApiKey}
              pexelsApiKey={props.pexelsApiKey}
              setPexelsApiKey={props.setPexelsApiKey}
              pexelsSettings={props.pexelsSettings}
              setPexelsSettings={props.setPexelsSettings}
              images={props.images}
              templates={props.templates}
              handleClearCache={props.handleClearCache}
              isUnlocked={isUnlocked}
              vaultAccounts={vaultAccounts}
              initVault={props.initVault}
              setActiveModal={setActiveModal}
              isPwaInstalled={isPwaInstalled}
              deferredPrompt={deferredPrompt}
              handleInstallPwa={props.handleInstallPwa}
              setShowPwaInstructionsModal={setShowPwaInstructionsModal}
              notify={notify}
              confirmDialog={confirmDialog}
              promptDialog={promptDialog}
              t={t}
            />
          </ModalSuspenseBoundary>
        )}

        <SecondaryModalsSection {...props} lastActiveModalRef={lastActiveModalRef} />
      </AnimatePresence>

      <PwaFloatingBanner
        isTauriEnv={props.isTauriEnv}
        isNeutralinoEnv={props.isNeutralinoEnv}
        handleInstallPwa={props.handleInstallPwa}
      />
    </>
  );
});

AppModals.displayName = 'AppModals';
