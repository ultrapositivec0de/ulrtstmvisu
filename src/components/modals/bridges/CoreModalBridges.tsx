import React from 'react';
import { useWorkspaceContext } from '../../../hooks/useWorkspaceContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { useModalStore } from '../../../store/modalStore';
import { useAppUIStore } from '../../../store/appUIStore';
import { useAuthSessionStore } from '../../../store/authSessionStore';
import { usePublishStore } from '../../../store/publishStore';
import { useFeedbackStore } from '../../../store/feedbackStore';
import { useNotificationsStore } from '../../../store/notificationsStore';
import { useUiOverlayStore } from '../../../store/uiOverlayStore';
import { useEditorStore } from '../../../store';
import { createRetryableLazy } from '../ModalSuspenseBoundary';
import { PwaFloatingBanner } from '../PwaFloatingBanner';
import {
  loadUnlockPinModal,
  loadKeysModal,
  loadPublishModal,
  loadSettingsModal,
} from '../modalLoaders';
import type { VaultSecretsProps } from './types';

const UnlockPinModal = createRetryableLazy(loadUnlockPinModal);
const KeysModal = createRetryableLazy(loadKeysModal);
const PublishModal = createRetryableLazy(loadPublishModal);
const SettingsModal = createRetryableLazy(loadSettingsModal);

export const UnlockPinModalBridge: React.FC<{ secrets: VaultSecretsProps }> = ({ secrets }) => {
  const { t } = useTranslation();
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const notify = useFeedbackStore((s) => s.notify);

  return (
    <UnlockPinModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      vaultPin={secrets.vaultPin}
      setVaultPin={secrets.setVaultPin}
      initVault={secrets.initVault}
      notify={notify}
      t={t}
    />
  );
};

export const KeysModalBridge: React.FC<{
  secrets: VaultSecretsProps;
  onClose: () => void;
}> = ({ secrets, onClose }) => {
  const { t } = useTranslation();
  const { editorState } = useWorkspaceContext();

  const username = useAuthSessionStore((s) => s.username);
  const setUsername = useAuthSessionStore((s) => s.setUsername);
  const authType = useAuthSessionStore((s) => s.authType);
  const setAuthType = useAuthSessionStore((s) => s.setAuthType);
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

  return (
    <KeysModal
      isOpen={true}
      onClose={onClose}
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
      vaultPin={secrets.vaultPin}
      setVaultPin={secrets.setVaultPin}
      initVault={secrets.initVault}
      pexelsApiKey={secrets.pexelsApiKey}
      setPexelsApiKey={secrets.setPexelsApiKey}
      pixabayApiKey={secrets.pixabayApiKey}
      setPixabayApiKey={secrets.setPixabayApiKey}
      unsplashAccessKey={secrets.unsplashAccessKey}
      setUnsplashAccessKey={secrets.setUnsplashAccessKey}
      performanceMode={editorState.performanceMode}
      setPerformanceMode={editorState.setPerformanceMode}
      notify={notify}
      confirmDialog={confirmDialog}
      promptDialog={promptDialog}
      t={t}
    />
  );
};

export const PublishModalBridge: React.FC<{ secrets: VaultSecretsProps }> = ({ secrets }) => {
  const { t, lang } = useTranslation();
  const { services, editorState } = useWorkspaceContext();
  const { postSettings, publishingQueue, publishingManager, publishingSuite } = services;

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
      vaultPin={secrets.vaultPin}
      setVaultPin={secrets.setVaultPin}
      initVault={secrets.initVault}
      pubTitle={pubTitle}
      setPubTitle={setPubTitle}
      pubTags={pubTags}
      setPubTags={setPubTags}
      rewardType={postSettings.rewardType}
      setRewardType={postSettings.setRewardType}
      removeTitleLine={postSettings.removeTitleLine}
      setRemoveTitleLine={postSettings.setRemoveTitleLine}
      beneficiaries={postSettings.beneficiaries}
      setBeneficiaries={postSettings.setBeneficiaries}
      benName={postSettings.benName}
      setBenName={postSettings.setBenName}
      benWeight={postSettings.benWeight}
      setBenWeight={postSettings.setBenWeight}
      showAdvancedPublish={postSettings.showAdvancedPublish}
      setShowAdvancedPublish={postSettings.setShowAdvancedPublish}
      scheduledTime={publishingQueue.scheduledTime}
      setScheduledTime={publishingQueue.setScheduledTime}
      setScheduleReason={publishingQueue.setScheduleReason}
      contentForPublish={contentForPublish}
      mentions={editorState.mentions}
      extractMentions={publishingManager?.extractMentions ?? (() => [])}
      performanceMode={editorState.performanceMode}
      addToQueue={publishingManager?.handleAddToQueue ?? publishingQueue.addToQueue ?? (() => {})}
      pubLog={pubLog}
      setPubLog={setPubLog}
      handlePublish={publishingManager?.handlePublish ?? (() => {})}
      setActiveModal={setActiveModal}
      tagGroups={postSettings.tagGroups}
      notify={notify}
      promptDialog={promptDialog}
      quickTags={quickTags}
      setQuickTags={setQuickTags}
      pinTag={pinTag}
      editingPermlink={editorState.editingPermlink ?? null}
      setEditingPermlink={editorState.setEditingPermlink}
      editingOriginalTitle={editorState.editingOriginalTitle ?? null}
      setEditingOriginalTitle={editorState.setEditingOriginalTitle}
      setIsPubTitleManuallyEdited={publishingSuite?.setIsPubTitleManuallyEdited}
      allowTitleChangeInEdit={publishingSuite?.allowTitleChangeInEdit ?? false}
      setAllowTitleChangeInEdit={publishingSuite?.setAllowTitleChangeInEdit}
      t={t}
    />
  );
};

export const SettingsModalBridge: React.FC<{ secrets: VaultSecretsProps }> = ({ secrets }) => {
  const { t, lang, setLang } = useTranslation();
  const { services, draftsManager, editorState, themeAndStyles, pwa } = useWorkspaceContext();
  const { postSettings, gallery, appBackup } = services;

  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const settingsTab = useAppUIStore((s) => s.settingsTab);
  const setSettingsTab = useAppUIStore((s) => s.setSettingsTab);
  const widgetPos = useUiOverlayStore((s) => s.widgetPos);
  const setWidgetPos = useUiOverlayStore((s) => s.setWidgetPos);

  const isUnlocked = useAuthSessionStore((s) => s.isUnlocked);
  const vaultAccounts = useAuthSessionStore((s) => s.vaultAccounts);
  const isPwaInstalled = useNotificationsStore((s) => s.isPwaInstalled);
  const deferredPrompt = useNotificationsStore((s) => s.deferredPrompt);
  const setShowPwaInstructionsModal = useNotificationsStore((s) => s.setShowPwaInstructionsModal);

  const notify = useFeedbackStore((s) => s.notify);
  const confirmDialog = useFeedbackStore((s) => s.confirmDialog);
  const promptDialog = useFeedbackStore((s) => s.promptDialog);

  return (
    <SettingsModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      settingsTab={settingsTab}
      setSettingsTab={setSettingsTab}
      lang={lang}
      setLang={setLang}
      themeColor={themeAndStyles.themeColor}
      setThemeColor={themeAndStyles.setThemeColor}
      visualStyle={themeAndStyles.visualStyle}
      setVisualStyle={themeAndStyles.setVisualStyle}
      isDarkMode={themeAndStyles.isDarkMode}
      neonTextColored={themeAndStyles.neonTextColored}
      setNeonTextColored={themeAndStyles.setNeonTextColored}
      editorFont={themeAndStyles.editorFont}
      setEditorFont={themeAndStyles.setEditorFont}
      editorFontSize={themeAndStyles.editorFontSize}
      setEditorFontSize={themeAndStyles.setEditorFontSize}
      toolbarIconSize={themeAndStyles.toolbarIconSize}
      setToolbarIconSize={themeAndStyles.setToolbarIconSize}
      uiScalePreset={themeAndStyles.uiScalePreset}
      setUiScalePreset={themeAndStyles.setUiScalePreset}
      applyUiScalePreset={themeAndStyles.applyUiScalePreset}
      headerIconSize={themeAndStyles.headerIconSize}
      setHeaderIconSize={themeAndStyles.setHeaderIconSize}
      headerHeight={themeAndStyles.headerHeight}
      setHeaderHeight={themeAndStyles.setHeaderHeight}
      headerHeightAuto={themeAndStyles.headerHeightAuto}
      setHeaderHeightAuto={themeAndStyles.setHeaderHeightAuto}
      galleryIconSize={themeAndStyles.galleryIconSize}
      setGalleryIconSize={themeAndStyles.setGalleryIconSize}
      wysiwygSpacing={themeAndStyles.wysiwygSpacing}
      setWysiwygSpacing={themeAndStyles.setWysiwygSpacing}
      widgetPos={widgetPos}
      setWidgetPos={setWidgetPos}
      isTrafficOptimized={gallery.isTrafficOptimized}
      setIsTrafficOptimized={gallery.setIsTrafficOptimized}
      syncScrollEnabled={editorState.syncScrollEnabled}
      setSyncScrollEnabled={editorState.setSyncScrollEnabled}
      performanceMode={editorState.performanceMode}
      setPerformanceMode={editorState.setPerformanceMode}
      showAdvancedSettings={postSettings.showAdvancedSettings}
      setShowAdvancedSettings={postSettings.setShowAdvancedSettings}
      appAgent={postSettings.appAgent}
      setAppAgent={postSettings.setAppAgent}
      imageInsertFormat={gallery.imageInsertFormat}
      setImageInsertFormat={gallery.setImageInsertFormat}
      unsplashAccessKey={secrets.unsplashAccessKey}
      setUnsplashAccessKey={secrets.setUnsplashAccessKey}
      pixabayApiKey={secrets.pixabayApiKey}
      setPixabayApiKey={secrets.setPixabayApiKey}
      pexelsApiKey={secrets.pexelsApiKey}
      setPexelsApiKey={secrets.setPexelsApiKey}
      pexelsSettings={gallery.pexelsSettings}
      setPexelsSettings={gallery.setPexelsSettings}
      images={gallery.images}
      templates={draftsManager.templates}
      handleClearCache={appBackup?.handleClearCache ?? (() => {})}
      isUnlocked={isUnlocked}
      vaultAccounts={vaultAccounts}
      initVault={secrets.initVault}
      setActiveModal={setActiveModal}
      isPwaInstalled={isPwaInstalled}
      deferredPrompt={deferredPrompt}
      handleInstallPwa={pwa.handleInstallPwa}
      setShowPwaInstructionsModal={setShowPwaInstructionsModal}
      notify={notify}
      confirmDialog={confirmDialog}
      promptDialog={promptDialog}
      t={t}
    />
  );
};

export const PwaFloatingBannerBridge: React.FC = React.memo(() => {
  const { appUI, pwa } = useWorkspaceContext();
  return (
    <PwaFloatingBanner
      isTauriEnv={appUI.isTauriEnv}
      isNeutralinoEnv={appUI.isNeutralinoEnv}
      handleInstallPwa={pwa.handleInstallPwa}
    />
  );
});

PwaFloatingBannerBridge.displayName = 'PwaFloatingBannerBridge';
