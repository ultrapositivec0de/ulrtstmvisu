import React from 'react';
import { COMMUNITIES, COMMON_TAGS } from '../../../data/communities';
import { useWorkspaceContext } from '../../../hooks/useWorkspaceContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { useModalStore } from '../../../store/modalStore';
import { useAppUIStore } from '../../../store/appUIStore';
import { useAuthSessionStore } from '../../../store/authSessionStore';
import { usePublishStore } from '../../../store/publishStore';
import { useFeedbackStore } from '../../../store/feedbackStore';
import { useNotificationsStore } from '../../../store/notificationsStore';
import { createRetryableLazy } from '../ModalSuspenseBoundary';
import {
  loadTagPresetsModal,
  loadTagGroupsModal,
  loadQuickStyleMenu,
  loadAboutModal,
  loadHiddenWalletModal,
} from '../modalLoaders';

const TagPresetsModal = createRetryableLazy(loadTagPresetsModal);
const TagGroupsModal = createRetryableLazy(loadTagGroupsModal);
const QuickStyleMenu = createRetryableLazy(loadQuickStyleMenu);
const AboutModal = createRetryableLazy(loadAboutModal);
const HiddenWalletModal = createRetryableLazy(loadHiddenWalletModal);

export const TagPresetsModalBridge: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useTranslation();
  const { services } = useWorkspaceContext();
  const pubTags = usePublishStore((s) => s.pubTags);
  const setPubTags = usePublishStore((s) => s.setPubTags);
  const pinTag = usePublishStore((s) => s.pinTag);

  return (
    <TagPresetsModal
      isOpen={true}
      onClose={onClose}
      pubTags={pubTags}
      setPubTags={setPubTags}
      toggleTag={services.appPublishing?.toggleTag ?? (() => {})}
      communities={COMMUNITIES}
      commonTags={COMMON_TAGS}
      pinTag={pinTag}
      t={t}
    />
  );
};

export const TagGroupsModalBridge: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useTranslation();
  const { services } = useWorkspaceContext();
  const pubTags = usePublishStore((s) => s.pubTags);
  const setPubTags = usePublishStore((s) => s.setPubTags);
  const pinTag = usePublishStore((s) => s.pinTag);
  const promptDialog = useFeedbackStore((s) => s.promptDialog);
  const confirmDialog = useFeedbackStore((s) => s.confirmDialog);

  return (
    <TagGroupsModal
      isOpen={true}
      onClose={onClose}
      tagGroups={services.postSettings.tagGroups}
      setTagGroups={services.postSettings.setTagGroups}
      pubTags={pubTags}
      setPubTags={setPubTags}
      promptDialog={promptDialog}
      confirmDialog={confirmDialog}
      pinTag={pinTag}
      t={t}
    />
  );
};

export const QuickStyleMenuBridge: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t } = useTranslation();
  const { themeAndStyles, editorState, appUI, pwa } = useWorkspaceContext();
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const setSettingsTab = useAppUIStore((s) => s.setSettingsTab);
  const isPwaInstalled = useNotificationsStore((s) => s.isPwaInstalled);

  return (
    <QuickStyleMenu
      isOpen={true}
      onClose={onClose}
      themeColor={themeAndStyles.themeColor}
      setThemeColor={themeAndStyles.setThemeColor}
      themes={themeAndStyles.activeAssortment}
      editorFont={themeAndStyles.editorFont}
      setEditorFont={themeAndStyles.setEditorFont}
      fontOptions={themeAndStyles.fontOptions}
      beautifyEnabled={editorState.beautifyEnabled}
      setBeautifyEnabled={editorState.setBeautifyEnabled}
      isDarkMode={themeAndStyles.isDarkMode}
      setIsDarkMode={themeAndStyles.setIsDarkMode}
      visualStyle={themeAndStyles.visualStyle}
      setVisualStyle={themeAndStyles.setVisualStyle}
      isPwaInstalled={isPwaInstalled}
      isTauriEnv={appUI.isTauriEnv}
      isNeutralinoEnv={appUI.isNeutralinoEnv}
      handleInstallPwa={pwa.handleInstallPwa}
      setSettingsTab={setSettingsTab}
      setActiveModal={setActiveModal}
      t={t}
    />
  );
};

export const AboutModalBridge: React.FC = () => {
  const { t } = useTranslation();
  const { services } = useWorkspaceContext();
  const setActiveModal = useModalStore((s) => s.setActiveModal);

  return (
    <AboutModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      appAgent={services.postSettings.appAgent}
      setAppAgent={services.postSettings.setAppAgent}
      t={t}
    />
  );
};

export const HiddenWalletModalBridge: React.FC = () => {
  const { t } = useTranslation();
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const modalParams = useModalStore((s) => s.modalParams);
  const authType = useAuthSessionStore((s) => s.authType);
  const username = useAuthSessionStore((s) => s.username);
  const keychainAccounts = useAuthSessionStore((s) => s.keychainAccounts);
  const notify = useFeedbackStore((s) => s.notify);
  const confirmDialog = useFeedbackStore((s) => s.confirmDialog);

  return (
    <HiddenWalletModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      currentKeychainUser={authType === 'KEYCHAIN' ? username : ''}
      keychainAccounts={keychainAccounts}
      initialTargetAccount={modalParams?.targetAccount}
      notify={notify}
      confirmDialog={confirmDialog}
      t={t}
    />
  );
};
