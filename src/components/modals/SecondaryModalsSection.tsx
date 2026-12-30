import React from 'react';
import { COMMUNITIES, COMMON_TAGS } from '../../data/communities';
import { ModalSuspenseBoundary } from './ModalSuspenseBoundary';
import {
  loadTemplatesModal,
  loadTagPresetsModal,
  loadSplitPostModal,
  loadDraftsModal,
  loadMentionsModal,
  loadQuickStyleMenu,
  loadAboutModal,
  loadTagGroupsModal,
  loadQueueModal,
  loadTableImportModal,
  loadVideoEmbedModal,
  loadHiddenWalletModal,
} from './modalLoaders';
import { useModalStore } from '../../store/modalStore';
import { useAppUIStore } from '../../store/appUIStore';
import { useAuthSessionStore } from '../../store/authSessionStore';
import { usePublishStore } from '../../store/publishStore';
import { useFeedbackStore } from '../../store/feedbackStore';
import { useNotificationsStore } from '../../store/notificationsStore';
import { useEditorStore } from '../../store';
import { useTranslation } from '../../hooks/useTranslation';

const TemplatesModal = React.lazy(loadTemplatesModal);
const TagPresetsModal = React.lazy(loadTagPresetsModal);
const SplitPostModal = React.lazy(loadSplitPostModal);
const DraftsModal = React.lazy(loadDraftsModal);
const MentionsModal = React.lazy(loadMentionsModal);
const QuickStyleMenu = React.lazy(loadQuickStyleMenu);
const AboutModal = React.lazy(loadAboutModal);
const TagGroupsModal = React.lazy(loadTagGroupsModal);
const QueueModal = React.lazy(loadQueueModal);
const TableImportModal = React.lazy(loadTableImportModal);
const VideoEmbedModal = React.lazy(loadVideoEmbedModal);
const HiddenWalletModal = React.lazy(loadHiddenWalletModal);

export interface SecondaryModalsSectionProps {
  lastActiveModalRef: React.MutableRefObject<string | null>;
  performanceMode: boolean;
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
  mentions: any[];
  setMentions: (m: any) => void;
  newMention: string;
  setNewMention: (n: string) => void;
  addMention: () => void;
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
  isTauriEnv: () => boolean;
  isNeutralinoEnv: () => boolean;
  handleInstallPwa: () => void;
  appAgent: string;
  setAppAgent: (agent: string) => void;
  appChangelog: any[];
  getChangelogText: () => string;
  tagGroups: any[];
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
  editingPermlink?: string | null;
  setEditingPermlink?: (p: string | null) => void;
  setEditingOriginalTitle?: (t: string | null) => void;
  setIsPubTitleManuallyEdited?: (v: boolean) => void;
  setAllowTitleChangeInEdit?: (v: boolean) => void;
}

export const SecondaryModalsSection: React.FC<SecondaryModalsSectionProps> = (props) => {
  const { t } = useTranslation();
  const activeModal = useModalStore((s) => s.activeModal);
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const isSMenuOpen = useModalStore((s) => s.isSMenuOpen);
  const setIsSMenuOpen = useModalStore((s) => s.setIsSMenuOpen);
  const modalParams = useModalStore((s) => s.modalParams);
  const setSettingsTab = useAppUIStore((s) => s.setSettingsTab);

  const authType = useAuthSessionStore((s) => s.authType);
  const username = useAuthSessionStore((s) => s.username);
  const keychainAccounts = useAuthSessionStore((s) => s.keychainAccounts);

  const pubTitle = usePublishStore((s) => s.pubTitle);
  const setPubTitle = usePublishStore((s) => s.setPubTitle);
  const pubTags = usePublishStore((s) => s.pubTags);
  const setPubTags = usePublishStore((s) => s.setPubTags);
  const pinTag = usePublishStore((s) => s.pinTag);

  const notify = useFeedbackStore((s) => s.notify);
  const confirmDialog = useFeedbackStore((s) => s.confirmDialog);
  const promptDialog = useFeedbackStore((s) => s.promptDialog);
  const isPwaInstalled = useNotificationsStore((s) => s.isPwaInstalled);
  const setContent = useEditorStore((s) => s.setContent);

  const returnFromPublishSubmodal = () => {
    setActiveModal(props.lastActiveModalRef.current === 'publish' ? 'publish' : null);
  };

  return (
    <>
      {activeModal === 'templates' && (
        <ModalSuspenseBoundary key="modal-templates" ariaLabel={t('loadingModal')}>
          <TemplatesModal
            isOpen={true}
            onClose={() => setActiveModal(null)}
            templates={props.templates}
            setTemplates={props.setTemplates}
            pubTags={pubTags}
            setPubTags={setPubTags}
            pubTitle={pubTitle}
            setPubTitle={setPubTitle}
            setContent={setContent}
            insertAtCursor={props.insertAtCursor}
            notify={notify}
            confirmDialog={confirmDialog}
            performanceMode={props.performanceMode}
            storageKey="steem_templates_v2"
            t={t}
          />
        </ModalSuspenseBoundary>
      )}

      {activeModal === 'tagPresets' && (
        <ModalSuspenseBoundary key="modal-tag-presets" ariaLabel={t('loadingModal')}>
          <TagPresetsModal
            isOpen={true}
            onClose={returnFromPublishSubmodal}
            pubTags={pubTags}
            setPubTags={setPubTags}
            toggleTag={props.toggleTag}
            communities={COMMUNITIES}
            commonTags={COMMON_TAGS}
            pinTag={pinTag}
            t={t}
          />
        </ModalSuspenseBoundary>
      )}

      {activeModal === 'splitPost' && (
        <ModalSuspenseBoundary key="modal-split-post" ariaLabel={t('loadingModal')}>
          <SplitPostModal
            isOpen={true}
            onClose={() => setActiveModal(null)}
            splitWords={props.splitWords}
            setSplitWords={props.setSplitWords}
            handleSplitPost={props.handleSplitPost}
            t={t}
          />
        </ModalSuspenseBoundary>
      )}

      {activeModal === 'drafts' && (
        <ModalSuspenseBoundary key="modal-drafts" ariaLabel={t('loadingModal')}>
          <DraftsModal
            isOpen={true}
            onClose={() => setActiveModal(null)}
            setContent={setContent}
            setPubTitle={setPubTitle}
            setPubTags={setPubTags}
            currentDraftId={props.currentDraftId}
            setCurrentDraftId={props.setCurrentDraftId}
            editorMode={props.editorMode}
            wysiwygRef={props.wysiwygRef}
            isSyncingRef={props.isSyncingRef}
            getMarked={props.getMarked}
            exportBackup={props.exportBackup}
            importBackup={props.importBackup}
            confirmDialog={confirmDialog}
            notify={notify}
            setActiveModal={setActiveModal}
            t={t}
            drafts={props.drafts}
            deleteDraft={props.deleteDraft}
            toggleDraftStatus={props.toggleDraftStatus}
            editingPermlink={props.editingPermlink}
            setEditingPermlink={props.setEditingPermlink}
            setEditingOriginalTitle={props.setEditingOriginalTitle}
            setIsPubTitleManuallyEdited={props.setIsPubTitleManuallyEdited}
            setAllowTitleChangeInEdit={props.setAllowTitleChangeInEdit}
          />
        </ModalSuspenseBoundary>
      )}

      {activeModal === 'mentions' && (
        <ModalSuspenseBoundary key="modal-mentions" ariaLabel={t('loadingModal')}>
          <MentionsModal
            isOpen={true}
            onClose={() => setActiveModal(null)}
            mentions={props.mentions}
            setMentions={props.setMentions}
            newMention={props.newMention}
            setNewMention={props.setNewMention}
            addMention={props.addMention}
            insertAtCursor={props.insertAtCursor}
            confirmDialog={confirmDialog}
            storageKey="steem_mentions_v2"
            t={t}
          />
        </ModalSuspenseBoundary>
      )}

      {isSMenuOpen && (
        <ModalSuspenseBoundary key="modal-quick-style" ariaLabel={t('loadingModal')}>
          <QuickStyleMenu
            isOpen={true}
            onClose={() => setIsSMenuOpen(false)}
            themeColor={props.themeColor}
            setThemeColor={props.setThemeColor}
            themes={props.activeAssortment}
            editorFont={props.editorFont}
            setEditorFont={props.setEditorFont}
            fontOptions={props.fontOptions}
            beautifyEnabled={props.beautifyEnabled}
            setBeautifyEnabled={props.setBeautifyEnabled}
            isDarkMode={props.isDarkMode}
            setIsDarkMode={props.setIsDarkMode}
            visualStyle={props.visualStyle}
            setVisualStyle={props.setVisualStyle}
            isPwaInstalled={isPwaInstalled}
            isTauriEnv={props.isTauriEnv}
            isNeutralinoEnv={props.isNeutralinoEnv}
            handleInstallPwa={props.handleInstallPwa}
            setSettingsTab={setSettingsTab}
            setActiveModal={setActiveModal}
            t={t}
          />
        </ModalSuspenseBoundary>
      )}

      {activeModal === 'about' && (
        <ModalSuspenseBoundary key="modal-about" ariaLabel={t('loadingModal')}>
          <AboutModal
            isOpen={true}
            onClose={() => setActiveModal(null)}
            appAgent={props.appAgent}
            setAppAgent={props.setAppAgent}
            changelog={props.appChangelog}
            getChangelogText={props.getChangelogText}
            t={t}
          />
        </ModalSuspenseBoundary>
      )}

      {activeModal === 'tagGroups' && (
        <ModalSuspenseBoundary key="modal-tag-groups" ariaLabel={t('loadingModal')}>
          <TagGroupsModal
            isOpen={true}
            onClose={returnFromPublishSubmodal}
            tagGroups={props.tagGroups}
            setTagGroups={props.setTagGroups}
            pubTags={pubTags}
            setPubTags={setPubTags}
            promptDialog={promptDialog}
            confirmDialog={confirmDialog}
            pinTag={pinTag}
            t={t}
          />
        </ModalSuspenseBoundary>
      )}

      {activeModal === 'queue' && (
        <ModalSuspenseBoundary key="modal-queue" ariaLabel={t('loadingModal')}>
          <QueueModal
            isOpen={true}
            onClose={() => setActiveModal(null)}
            queue={props.queue}
            setQueue={props.setQueue}
            publishFromQueue={props.publishFromQueue}
            removeFromQueue={props.removeFromQueue}
            rescheduleQueueItem={props.rescheduleQueueItem}
            awaitingVaultIds={props.awaitingVaultIds}
            onUnlockVault={() => setActiveModal('unlock-pin')}
            confirmDialog={confirmDialog}
            t={t}
          />
        </ModalSuspenseBoundary>
      )}

      {activeModal === 'tableImport' && (
        <ModalSuspenseBoundary key="modal-table-import" ariaLabel={t('loadingModal')}>
          <TableImportModal
            isOpen={true}
            onClose={() => setActiveModal(null)}
            tableImportText={props.tableImportText}
            setTableImportText={props.setTableImportText}
            tableImportFormat={props.tableImportFormat}
            setTableImportFormat={props.setTableImportFormat}
            processTableImport={props.processTableImport}
            t={t}
          />
        </ModalSuspenseBoundary>
      )}

      {activeModal === 'videoEmbed' && (
        <ModalSuspenseBoundary key="modal-video-embed" ariaLabel={t('loadingModal')}>
          <VideoEmbedModal
            isOpen={true}
            onClose={() => setActiveModal(null)}
            insertAtCursor={props.insertAtCursor}
            notify={notify}
            t={t}
          />
        </ModalSuspenseBoundary>
      )}

      {activeModal === 'hiddenWallet' && (
        <ModalSuspenseBoundary key="modal-hidden-wallet" ariaLabel={t('loadingModal')}>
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
        </ModalSuspenseBoundary>
      )}
    </>
  );
};
