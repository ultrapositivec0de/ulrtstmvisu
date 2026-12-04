import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Download } from 'lucide-react';
import { cn } from '../../lib/utils';
import { COMMUNITIES, COMMON_TAGS } from '../../data/communities';

import { useModalStore } from '../../stores/useModalStore';
import { useAppUIStore } from '../../stores/useAppUIStore';
import { useDeviceStore } from '../../store/deviceStore';
import { useOnboardingStore } from '../../store/onboardingStore';

const UnlockPinModal = React.lazy(() => import('./UnlockPinModal').then(m => ({ default: m.UnlockPinModal })));
const KeysModal = React.lazy(() => import('./KeysModal').then(m => ({ default: m.KeysModal })));
const PublishModal = React.lazy(() => import('./PublishModal').then(m => ({ default: m.PublishModal })));
const TemplatesModal = React.lazy(() => import('./TemplatesModal').then(m => ({ default: m.TemplatesModal })));
const TagPresetsModal = React.lazy(() => import('./TagPresetsModal').then(m => ({ default: m.TagPresetsModal })));
const SplitPostModal = React.lazy(() => import('./SplitPostModal').then(m => ({ default: m.SplitPostModal })));
const DraftsModal = React.lazy(() => import('./DraftsModal').then(m => ({ default: m.DraftsModal })));
const MentionsModal = React.lazy(() => import('./MentionsModal').then(m => ({ default: m.MentionsModal })));
const QuickStyleMenu = React.lazy(() => import('./QuickStyleMenu').then(m => ({ default: m.QuickStyleMenu })));
const AboutModal = React.lazy(() => import('./AboutModal').then(m => ({ default: m.AboutModal })));
const TagGroupsModal = React.lazy(() => import('./TagGroupsModal').then(m => ({ default: m.TagGroupsModal })));
const QueueModal = React.lazy(() => import('./QueueModal').then(m => ({ default: m.QueueModal })));
const TableImportModal = React.lazy(() => import('./TableImportModal').then(m => ({ default: m.TableImportModal })));
const VideoEmbedModal = React.lazy(() => import('../editor/VideoEmbedModal').then(m => ({ default: m.VideoEmbedModal })));
const SettingsModal = React.lazy(() => import('./SettingsModal').then(m => ({ default: m.SettingsModal })));
const PwaInstructionsModal = React.lazy(() => import('./PwaInstructionsModal').then(m => ({ default: m.PwaInstructionsModal })));
const HiddenWalletModal = React.lazy(() => import('../wallet/HiddenWalletModal').then(m => ({ default: m.HiddenWalletModal })));

export interface AppModalsProps {
  activeModal: string | null;
  setActiveModal: (modal: string | null) => void;
  // UnlockPinModal & KeysModal
  vaultPin: string;
  setVaultPin: (pin: string) => void;
  initVault: (pin?: string) => any;
  username: string;
  setUsername: (u: string) => void;
  isVaultInitialized: boolean;
  isUnlocked: boolean;
  vaultAccounts: any[];
  pexelsApiKey: string | null;
  setPexelsApiKey: (k: string | null) => void;
  pixabayApiKey: string | null;
  setPixabayApiKey: (k: string | null) => void;
  unsplashAccessKey: string | null;
  setUnsplashAccessKey: (k: string | null) => void;
  performanceMode: boolean;
  setPerformanceMode: (p: boolean) => void;
  notify: (msg: string, type?: any) => void;
  confirmDialog: (opts: any) => Promise<boolean>;
  promptDialog: (opts: any) => Promise<string | null>;

  // PublishModal
  lang: string;
  authType: any;
  setAuthType: (a: any) => void;
  selectedVaultUser: string;
  setSelectedVaultUser: (u: string) => void;
  keychainAccounts?: string[];
  addKeychainAccount?: (acc: string) => void;
  removeKeychainAccount?: (acc: string) => void;
  switchIdentity?: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
  pubTitle: string;
  setPubTitle: (t: string) => void;
  pubTags: string;
  setPubTags: any;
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
  contentForPublish: string;
  mentions: any[];
  extractMentions: (text: string) => string[];
  addToQueue: () => void;
  pubLog: { msg: string; type: any };
  setPubLog: (log: { msg: string; type: any }) => void;
  handlePublish: () => void;
  tagGroups: any[];

  // TemplatesModal & TagPresetsModal & SplitPostModal
  templates: any[];
  setTemplates: (t: any) => void;
  setContent: (c: string) => void;
  insertAtCursor: (text: string, selectionMode?: 'end' | 'select') => void;
  toggleTag: (tag: string) => void;
  splitWords: number;
  setSplitWords: (w: number) => void;
  handleSplitPost: () => void;

  // DraftsModal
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

  // MentionsModal
  setMentions: (m: any) => void;
  newMention: string;
  setNewMention: (n: string) => void;
  addMention: () => void;

  // QuickStyleMenu
  isSMenuOpen: boolean;
  setIsSMenuOpen: (open: boolean) => void;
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
  isPwaInstalled: boolean;
  isTauriEnv: () => boolean;
  isNeutralinoEnv: () => boolean;
  handleInstallPwa: () => void;
  setSettingsTab: (tab: any) => void;

  // AboutModal
  appAgent: string;
  setAppAgent: (agent: string) => void;
  appChangelog: any[];
  getChangelogText: () => string;

  // TagGroupsModal & QueueModal & TableImportModal
  setTagGroups: (tg: any) => void;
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

  // SettingsModal
  settingsTab: any;
  setLang: (l: string) => void;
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
  widgetPos: 'bottom' | 'floating' | 'hidden';
  setWidgetPos: (pos: 'bottom' | 'floating' | 'hidden') => void;
  isTrafficOptimized: boolean;
  setIsTrafficOptimized: (opt: boolean) => void;
  syncScrollEnabled: boolean;
  setSyncScrollEnabled: (s: boolean) => void;
  showAdvancedSettings: boolean;
  setShowAdvancedSettings: (s: boolean) => void;
  imageInsertFormat: any;
  setImageInsertFormat: (f: any) => void;
  pexelsSettings: any;
  setPexelsSettings: (s: any) => void;
  images: any[];
  handleClearCache: (selection?: any, nativePaths?: string[]) => Promise<boolean> | void;

  // PWA Banner & Modal
  showPwaBanner: boolean;
  setShowPwaBanner: (show: boolean) => void;
  isEditorFullScreen: boolean;
  isFullScreen: boolean;
  showPwaInstructionsModal: boolean;
  setShowPwaInstructionsModal: (show: boolean) => void;
  deferredPrompt: any;
  quickTags: string[];
  setQuickTags: (tags: string[]) => void;
  pinTag: (tag: string) => void;
  editingPermlink?: string | null;
  setEditingPermlink?: (p: string | null) => void;
  editingOriginalTitle?: string | null;
  setEditingOriginalTitle?: (t: string | null) => void;
  isPubTitleManuallyEdited?: boolean;
  setIsPubTitleManuallyEdited?: (v: boolean) => void;
  allowTitleChangeInEdit?: boolean;
  setAllowTitleChangeInEdit?: (v: boolean) => void;
  suppressFloatingBanners?: boolean;

  t: (key: any) => string;
}

export const AppModals: React.FC<AppModalsProps> = (props) => {
  const storeIsSMenuOpen = useModalStore(s => s.isSMenuOpen);
  const storeSetIsSMenuOpen = useModalStore(s => s.setIsSMenuOpen);
  const modalParams = useModalStore(s => s.modalParams);
  const isSidebarOpen = useAppUIStore(s => s.isSidebarOpen);
  const isMobileLayout = useDeviceStore(s => s.isMobileLayout);
  const isKeyboardOpen = useDeviceStore(s => s.isKeyboardOpen);
  const isInteractiveGuideEnabled = useOnboardingStore(s => s.isInteractiveGuideEnabled);

  const {
    activeModal,
    setActiveModal,
    vaultPin,
    setVaultPin,
    initVault,
    username,
    setUsername,
    isVaultInitialized,
    isUnlocked,
    vaultAccounts,
    pexelsApiKey,
    setPexelsApiKey,
    pixabayApiKey,
    setPixabayApiKey,
    unsplashAccessKey,
    setUnsplashAccessKey,
    performanceMode,
    setPerformanceMode,
    notify,
    confirmDialog,
    promptDialog,
    lang,
    authType,
    setAuthType,
    selectedVaultUser,
    setSelectedVaultUser,
    keychainAccounts,
    addKeychainAccount,
    removeKeychainAccount,
    switchIdentity,
    pubTitle,
    setPubTitle,
    pubTags,
    setPubTags,
    rewardType,
    setRewardType,
    removeTitleLine,
    setRemoveTitleLine,
    beneficiaries,
    setBeneficiaries,
    benName,
    setBenName,
    benWeight,
    setBenWeight,
    showAdvancedPublish,
    setShowAdvancedPublish,
    scheduledTime,
    setScheduledTime,
    setScheduleReason,
    contentForPublish,
    mentions,
    extractMentions,
    addToQueue,
    pubLog,
    setPubLog,
    handlePublish,
    tagGroups,
    templates,
    setTemplates,
    setContent,
    insertAtCursor,
    toggleTag,
    splitWords,
    setSplitWords,
    handleSplitPost,
    currentDraftId,
    setCurrentDraftId,
    editorMode,
    wysiwygRef,
    isSyncingRef,
    getMarked,
    exportBackup,
    importBackup,
    drafts,
    deleteDraft,
    toggleDraftStatus,
    setMentions,
    newMention,
    setNewMention,
    addMention,
    isSMenuOpen,
    setIsSMenuOpen,
    themeColor,
    setThemeColor,
    activeAssortment,
    editorFont,
    setEditorFont,
    fontOptions,
    beautifyEnabled,
    setBeautifyEnabled,
    isDarkMode,
    setIsDarkMode,
    visualStyle,
    setVisualStyle,
    isPwaInstalled,
    isTauriEnv,
    isNeutralinoEnv,
    handleInstallPwa,
    setSettingsTab,
    appAgent,
    setAppAgent,
    appChangelog,
    getChangelogText,
    setTagGroups,
    queue,
    setQueue,
    publishFromQueue,
    removeFromQueue,
    rescheduleQueueItem,
    awaitingVaultIds,
    tableImportText,
    setTableImportText,
    tableImportFormat,
    setTableImportFormat,
    processTableImport,
    settingsTab,
    setLang,
    neonTextColored,
    setNeonTextColored,
    editorFontSize,
    setEditorFontSize,
    toolbarIconSize,
    setToolbarIconSize,
    uiScalePreset,
    setUiScalePreset,
    applyUiScalePreset,
    headerIconSize,
    setHeaderIconSize,
    headerHeight,
    setHeaderHeight,
    headerHeightAuto,
    setHeaderHeightAuto,
    galleryIconSize,
    setGalleryIconSize,
    wysiwygSpacing,
    setWysiwygSpacing,
    widgetPos,
    setWidgetPos,
    isTrafficOptimized,
    setIsTrafficOptimized,
    syncScrollEnabled,
    setSyncScrollEnabled,
    showAdvancedSettings,
    setShowAdvancedSettings,
    imageInsertFormat,
    setImageInsertFormat,
    pexelsSettings,
    setPexelsSettings,
    images,
    handleClearCache,
    showPwaBanner,
    setShowPwaBanner,
    isEditorFullScreen,
    isFullScreen,
    showPwaInstructionsModal,
    setShowPwaInstructionsModal,
    deferredPrompt,
    quickTags,
    setQuickTags,
    pinTag,
    editingPermlink,
    setEditingPermlink,
    editingOriginalTitle,
    setEditingOriginalTitle,
    isPubTitleManuallyEdited,
    setIsPubTitleManuallyEdited,
    allowTitleChangeInEdit,
    setAllowTitleChangeInEdit,
    suppressFloatingBanners = false,
    t
  } = props;

  const [isPwaDwellReady, setIsPwaDwellReady] = React.useState(false);

  React.useEffect(() => {
    if (suppressFloatingBanners || !showPwaBanner || isPwaInstalled) {
      return;
    }
    const timer = setTimeout(() => {
      setIsPwaDwellReady(true);
    }, 6500);
    return () => clearTimeout(timer);
  }, [suppressFloatingBanners, showPwaBanner, isPwaInstalled]);

  const lastActiveModalRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (activeModal) {
      if (activeModal !== 'tagPresets' && activeModal !== 'tagGroups' && activeModal !== 'keys') {
        lastActiveModalRef.current = activeModal;
      }
    } else {
      lastActiveModalRef.current = null;
    }
  }, [activeModal]);

  return (
    <>
{/* Modals */}
      <React.Suspense fallback={null}>
        <AnimatePresence>
          {activeModal === 'unlock-pin' && (
            <UnlockPinModal
              key="modal-unlock-pin"
              isOpen={true}
              onClose={() => setActiveModal(null)}
              vaultPin={vaultPin}
              setVaultPin={setVaultPin}
              initVault={initVault}
              notify={notify}
              t={t}
            />
          )}

          {activeModal === 'keys' && (
            <KeysModal
              key="modal-keys"
              isOpen={true}
          onClose={() => {
            if (lastActiveModalRef.current === 'publish') {
              setActiveModal('publish');
            } else {
              setActiveModal(null);
            }
          }}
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
          vaultPin={vaultPin}
          setVaultPin={setVaultPin}
          initVault={initVault}
          pexelsApiKey={pexelsApiKey}
          setPexelsApiKey={setPexelsApiKey}
          pixabayApiKey={pixabayApiKey}
          setPixabayApiKey={setPixabayApiKey}
          unsplashAccessKey={unsplashAccessKey}
          setUnsplashAccessKey={setUnsplashAccessKey}
          performanceMode={performanceMode}
          setPerformanceMode={setPerformanceMode}
          notify={notify}
          confirmDialog={confirmDialog}
          promptDialog={promptDialog}
          t={t}
        />
          )}

          {activeModal === 'publish' && (
            <PublishModal
              key="modal-publish"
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
          vaultPin={vaultPin}
          setVaultPin={setVaultPin}
          initVault={initVault}
          pubTitle={pubTitle}
          setPubTitle={setPubTitle}
          pubTags={pubTags}
          setPubTags={setPubTags}
          rewardType={rewardType}
          setRewardType={setRewardType}
          removeTitleLine={removeTitleLine}
          setRemoveTitleLine={setRemoveTitleLine}
          beneficiaries={beneficiaries}
          setBeneficiaries={setBeneficiaries}
          benName={benName}
          setBenName={setBenName}
          benWeight={benWeight}
          setBenWeight={setBenWeight}
          showAdvancedPublish={showAdvancedPublish}
          setShowAdvancedPublish={setShowAdvancedPublish}
          scheduledTime={scheduledTime}
          setScheduledTime={setScheduledTime}
          setScheduleReason={setScheduleReason}
          contentForPublish={contentForPublish}
          mentions={mentions}
          extractMentions={extractMentions}
          performanceMode={performanceMode}
          addToQueue={addToQueue}
          pubLog={pubLog}
          setPubLog={setPubLog}
          handlePublish={handlePublish}
          setActiveModal={setActiveModal}
          tagGroups={tagGroups}
          notify={notify}
          promptDialog={promptDialog}
          quickTags={quickTags}
          setQuickTags={setQuickTags}
          pinTag={pinTag}
          editingPermlink={editingPermlink}
          setEditingPermlink={setEditingPermlink}
          editingOriginalTitle={editingOriginalTitle}
          setEditingOriginalTitle={setEditingOriginalTitle}
          setIsPubTitleManuallyEdited={setIsPubTitleManuallyEdited}
          allowTitleChangeInEdit={allowTitleChangeInEdit}
          setAllowTitleChangeInEdit={setAllowTitleChangeInEdit}
          t={t}
        />
          )}

          {activeModal === 'templates' && (
            <TemplatesModal
              key="modal-templates"
              isOpen={true}
          onClose={() => setActiveModal(null)}
          templates={templates}
          setTemplates={setTemplates}
          pubTags={pubTags}
          setPubTags={setPubTags}
          pubTitle={pubTitle}
          setPubTitle={setPubTitle}
          setContent={setContent}
          insertAtCursor={insertAtCursor}
          notify={notify}
          confirmDialog={confirmDialog}
          performanceMode={performanceMode}
          storageKey="steem_templates_v2"
          t={t}
        />
          )}

          {activeModal === 'tagPresets' && (
            <TagPresetsModal
              key="modal-tag-presets"
              isOpen={true}
          onClose={() => {
            if (lastActiveModalRef.current === 'publish') {
              setActiveModal('publish');
            } else {
              setActiveModal(null);
            }
          }}
          pubTags={pubTags}
          setPubTags={setPubTags}
          toggleTag={toggleTag}
          communities={COMMUNITIES}
          commonTags={COMMON_TAGS}
          pinTag={pinTag}
          t={t}
        />
          )}

          {activeModal === 'splitPost' && (
            <SplitPostModal
              key="modal-split-post"
              isOpen={true}
          onClose={() => setActiveModal(null)}
          splitWords={splitWords}
          setSplitWords={setSplitWords}
          handleSplitPost={handleSplitPost}
          t={t}
        />
          )}

          {activeModal === 'drafts' && (
            <DraftsModal
              key="modal-drafts"
              isOpen={true}
          onClose={() => setActiveModal(null)}
          setContent={setContent}
          setPubTitle={setPubTitle}
          setPubTags={setPubTags}
          currentDraftId={currentDraftId}
          setCurrentDraftId={setCurrentDraftId}
          editorMode={editorMode}
          wysiwygRef={wysiwygRef}
          isSyncingRef={isSyncingRef}
          getMarked={getMarked}
          exportBackup={exportBackup}
          importBackup={importBackup}
          confirmDialog={confirmDialog}
          notify={notify}
          setActiveModal={setActiveModal}
          t={t}
          drafts={drafts}
          deleteDraft={deleteDraft}
          toggleDraftStatus={toggleDraftStatus}
          editingPermlink={editingPermlink}
          setEditingPermlink={setEditingPermlink}
          setEditingOriginalTitle={setEditingOriginalTitle}
          setIsPubTitleManuallyEdited={setIsPubTitleManuallyEdited}
          setAllowTitleChangeInEdit={setAllowTitleChangeInEdit}
        />
          )}

          {activeModal === 'mentions' && (
            <MentionsModal
              key="modal-mentions"
              isOpen={true}
          onClose={() => setActiveModal(null)}
          mentions={mentions}
          setMentions={setMentions}
          newMention={newMention}
          setNewMention={setNewMention}
          addMention={addMention}
          insertAtCursor={insertAtCursor}
          confirmDialog={confirmDialog}
          storageKey="steem_mentions_v2"
          t={t}
        />
          )}

          {(isSMenuOpen || storeIsSMenuOpen) && (
            <QuickStyleMenu
              key="modal-quick-style"
              isOpen={true}
          onClose={() => {
            setIsSMenuOpen(false);
            storeSetIsSMenuOpen(false);
          }}
          themeColor={themeColor}
          setThemeColor={setThemeColor}
          themes={activeAssortment}
          editorFont={editorFont}
          setEditorFont={setEditorFont}
          fontOptions={fontOptions}
          beautifyEnabled={beautifyEnabled}
          setBeautifyEnabled={setBeautifyEnabled}
          isDarkMode={isDarkMode}
          setIsDarkMode={setIsDarkMode}
          visualStyle={visualStyle}
          setVisualStyle={setVisualStyle}
          isPwaInstalled={isPwaInstalled}
          isTauriEnv={isTauriEnv}
          isNeutralinoEnv={isNeutralinoEnv}
          handleInstallPwa={handleInstallPwa}
          setSettingsTab={setSettingsTab}
          setActiveModal={setActiveModal}
          t={t}
        />
          )}

          {activeModal === 'about' && (
            <AboutModal
              key="modal-about"
              isOpen={true}
          onClose={() => setActiveModal(null)}
          appAgent={appAgent}
          setAppAgent={setAppAgent}
          changelog={appChangelog}
          getChangelogText={getChangelogText}
          t={t}
        />
          )}

          {activeModal === 'tagGroups' && (
            <TagGroupsModal
              key="modal-tag-groups"
              isOpen={true}
          onClose={() => {
            if (lastActiveModalRef.current === 'publish') {
              setActiveModal('publish');
            } else {
              setActiveModal(null);
            }
          }}
          tagGroups={tagGroups}
          setTagGroups={setTagGroups}
          pubTags={pubTags}
          setPubTags={setPubTags}
          promptDialog={promptDialog}
          confirmDialog={confirmDialog}
          pinTag={pinTag}
          t={t}
        />
          )}

          {activeModal === 'queue' && (
            <QueueModal
              key="modal-queue"
              isOpen={true}
          onClose={() => setActiveModal(null)}
          queue={queue}
          setQueue={setQueue}
          publishFromQueue={publishFromQueue}
          removeFromQueue={removeFromQueue}
          rescheduleQueueItem={rescheduleQueueItem}
          awaitingVaultIds={awaitingVaultIds}
          onUnlockVault={() => setActiveModal('unlock-pin')}
          confirmDialog={confirmDialog}
          t={t}
        />
          )}

          {activeModal === 'tableImport' && (
            <TableImportModal
              key="modal-table-import"
              isOpen={true}
          onClose={() => setActiveModal(null)}
          tableImportText={tableImportText}
          setTableImportText={setTableImportText}
          tableImportFormat={tableImportFormat}
          setTableImportFormat={setTableImportFormat}
          processTableImport={processTableImport}
          t={t}
        />
          )}

          {activeModal === 'videoEmbed' && (
            <VideoEmbedModal
              key="modal-video-embed"
              isOpen={true}
              onClose={() => setActiveModal(null)}
              insertAtCursor={insertAtCursor}
              notify={notify}
              t={t}
            />
          )}

          {activeModal === 'settings' && (
            <SettingsModal
              key="modal-settings"
              isOpen={true}
          onClose={() => setActiveModal(null)}
          settingsTab={settingsTab}
          setSettingsTab={setSettingsTab}
          lang={lang}
          setLang={setLang}
          themeColor={themeColor}
          setThemeColor={setThemeColor}
          visualStyle={visualStyle}
          setVisualStyle={setVisualStyle}
          isDarkMode={isDarkMode}
          neonTextColored={neonTextColored}
          setNeonTextColored={setNeonTextColored}
          editorFont={editorFont}
          setEditorFont={setEditorFont}
          editorFontSize={editorFontSize}
          setEditorFontSize={setEditorFontSize}
          toolbarIconSize={toolbarIconSize}
          setToolbarIconSize={setToolbarIconSize}
          uiScalePreset={uiScalePreset}
          setUiScalePreset={setUiScalePreset}
          applyUiScalePreset={applyUiScalePreset}
          headerIconSize={headerIconSize}
          setHeaderIconSize={setHeaderIconSize}
          headerHeight={headerHeight}
          setHeaderHeight={setHeaderHeight}
          headerHeightAuto={headerHeightAuto}
          setHeaderHeightAuto={setHeaderHeightAuto}
          galleryIconSize={galleryIconSize}
          setGalleryIconSize={setGalleryIconSize}
          wysiwygSpacing={wysiwygSpacing}
          setWysiwygSpacing={setWysiwygSpacing}
          widgetPos={widgetPos}
          setWidgetPos={setWidgetPos}
          isTrafficOptimized={isTrafficOptimized}
          setIsTrafficOptimized={setIsTrafficOptimized}
          syncScrollEnabled={syncScrollEnabled}
          setSyncScrollEnabled={setSyncScrollEnabled}
          performanceMode={performanceMode}
          setPerformanceMode={setPerformanceMode}
          showAdvancedSettings={showAdvancedSettings}
          setShowAdvancedSettings={setShowAdvancedSettings}
          appAgent={appAgent}
          setAppAgent={setAppAgent}
          imageInsertFormat={imageInsertFormat}
          setImageInsertFormat={setImageInsertFormat}
          unsplashAccessKey={unsplashAccessKey}
          setUnsplashAccessKey={setUnsplashAccessKey}
          pixabayApiKey={pixabayApiKey}
          setPixabayApiKey={setPixabayApiKey}
          pexelsApiKey={pexelsApiKey}
          setPexelsApiKey={setPexelsApiKey}
          pexelsSettings={pexelsSettings}
          setPexelsSettings={setPexelsSettings}
          images={images}
          templates={templates}
          handleClearCache={handleClearCache}
          isUnlocked={isUnlocked}
          vaultAccounts={vaultAccounts}
          initVault={initVault}
          setActiveModal={setActiveModal}
          isPwaInstalled={isPwaInstalled}
          deferredPrompt={deferredPrompt}
          handleInstallPwa={handleInstallPwa}
          setShowPwaInstructionsModal={setShowPwaInstructionsModal}
          notify={notify}
          confirmDialog={confirmDialog}
          promptDialog={promptDialog}
          t={t}
        />
          )}

          {activeModal === 'hiddenWallet' && (
            <HiddenWalletModal
              key="modal-hidden-wallet"
              isOpen={true}
              onClose={() => setActiveModal(null)}
              currentKeychainUser={authType === 'KEYCHAIN' ? username : ''}
              keychainAccounts={keychainAccounts}
              initialTargetAccount={modalParams?.targetAccount}
              notify={notify}
              confirmDialog={confirmDialog}
              t={t}
            />
          )}
        </AnimatePresence>
      </React.Suspense>

      {/* Floating PWA Promotion Banner (non-intrusive, top-safe on mobile so it never collides with TamedWidget/MobileBottomBar) */}
      <AnimatePresence>
        {showPwaBanner &&
          isPwaDwellReady &&
          !suppressFloatingBanners &&
          !activeModal &&
          !isKeyboardOpen &&
          !isInteractiveGuideEnabled &&
          !(isMobileLayout && isSidebarOpen) &&
          !isPwaInstalled &&
          !isTauriEnv() &&
          !isNeutralinoEnv() &&
          !isEditorFullScreen &&
          !isFullScreen && (
          <motion.div
            key="pwa-floating-banner"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-[calc(var(--header-height,3.5rem)+env(safe-area-inset-top,0px)+0.5rem)] bottom-auto left-3 right-3 mx-auto lg:top-auto lg:bottom-6 lg:left-auto lg:right-6 lg:mx-0 z-[165] max-w-sm"
          >
            <div className="p-3.5 bg-[var(--modal-bg)]/95 backdrop-blur-md border border-cyan-500/30 rounded-2xl shadow-2xl shadow-cyan-950/30 flex flex-col gap-2.5">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-[var(--text-on-accent)] font-black text-base shrink-0 shadow-md shadow-cyan-500/20">
                  S
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-primary leading-tight">{t('pwaBannerTitle')}</h4>
                  <p className="text-[11px] text-muted-token mt-0.5 leading-snug">{t('pwaBannerDesc')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowPwaBanner(false);
                    try { localStorage.setItem('steem_pwa_banner_dismissed', 'true'); } catch { /* ignore storage error */ }
                  }}
                  className="text-muted-token hover:text-primary p-1 -mr-1 -mt-1 transition-colors cursor-pointer"
                  title={t('pwaBannerDismiss')}
                  aria-label={t('pwaBannerDismiss')}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={handleInstallPwa}
                  className="flex-1 py-2 px-3 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-[var(--text-on-accent)] text-xs font-black uppercase tracking-wider rounded-xl shadow-md shadow-cyan-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download size={14} />
                  {t('pwaBannerInstall')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPwaBanner(false);
                    try { localStorage.setItem('steem_pwa_banner_dismissed', 'true'); } catch { /* ignore storage error */ }
                  }}
                  className="py-2 px-3 bg-[var(--bg-card)]/80 hover:surface-card text-secondary text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  {t('pwaBannerDismiss')}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PWA Step-by-Step Installation Instructions Modal */}
      {showPwaInstructionsModal && (
        <React.Suspense fallback={null}>
          <PwaInstructionsModal
            isOpen={true}
            onClose={() => setShowPwaInstructionsModal(false)}
            deferredPrompt={deferredPrompt}
            handleInstallPwa={handleInstallPwa}
            t={t}
          />
        </React.Suspense>
      )}
    </>
  );
};
