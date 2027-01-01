import React from 'react';
import { useWorkspaceContext } from '../../../hooks/useWorkspaceContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { useModalStore } from '../../../store/modalStore';
import { usePublishStore } from '../../../store/publishStore';
import { useFeedbackStore } from '../../../store/feedbackStore';
import { useEditorStore } from '../../../store';
import { createRetryableLazy } from '../ModalSuspenseBoundary';
import {
  loadTemplatesModal,
  loadDraftsModal,
  loadQueueModal,
  loadMentionsModal,
  loadSplitPostModal,
  loadTableImportModal,
  loadVideoEmbedModal,
} from '../modalLoaders';

const TemplatesModal = createRetryableLazy(loadTemplatesModal);
const DraftsModal = createRetryableLazy(loadDraftsModal);
const QueueModal = createRetryableLazy(loadQueueModal);
const MentionsModal = createRetryableLazy(loadMentionsModal);
const SplitPostModal = createRetryableLazy(loadSplitPostModal);
const TableImportModal = createRetryableLazy(loadTableImportModal);
const VideoEmbedModal = createRetryableLazy(loadVideoEmbedModal);

export const TemplatesModalBridge: React.FC = () => {
  const { t } = useTranslation();
  const { draftsManager, editorCore, editorState } = useWorkspaceContext();
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const pubTags = usePublishStore((s) => s.pubTags);
  const setPubTags = usePublishStore((s) => s.setPubTags);
  const pubTitle = usePublishStore((s) => s.pubTitle);
  const setPubTitle = usePublishStore((s) => s.setPubTitle);
  const notify = useFeedbackStore((s) => s.notify);
  const confirmDialog = useFeedbackStore((s) => s.confirmDialog);
  const setContent = useEditorStore((s) => s.setContent);

  return (
    <TemplatesModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      templates={draftsManager.templates}
      setTemplates={draftsManager.setTemplates}
      pubTags={pubTags}
      setPubTags={setPubTags}
      pubTitle={pubTitle}
      setPubTitle={setPubTitle}
      setContent={setContent}
      insertAtCursor={editorCore.insertAtCursor}
      notify={notify}
      confirmDialog={confirmDialog}
      performanceMode={editorState.performanceMode}
      storageKey="steem_templates_v2"
      t={t}
    />
  );
};

export const SplitPostModalBridge: React.FC = () => {
  const { t } = useTranslation();
  const { editorState, services } = useWorkspaceContext();
  const setActiveModal = useModalStore((s) => s.setActiveModal);

  return (
    <SplitPostModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      splitWords={editorState.splitWords}
      setSplitWords={editorState.setSplitWords}
      handleSplitPost={services.publishingManager?.handleSplitPost ?? (() => {})}
      t={t}
    />
  );
};

export const DraftsModalBridge: React.FC = () => {
  const { t } = useTranslation();
  const { draftsManager, editorCore, editorState, domRefs, services, getMarked } = useWorkspaceContext();
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const setPubTitle = usePublishStore((s) => s.setPubTitle);
  const setPubTags = usePublishStore((s) => s.setPubTags);
  const notify = useFeedbackStore((s) => s.notify);
  const confirmDialog = useFeedbackStore((s) => s.confirmDialog);
  const setContent = useEditorStore((s) => s.setContent);

  return (
    <DraftsModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      setContent={setContent}
      setPubTitle={setPubTitle}
      setPubTags={setPubTags}
      currentDraftId={draftsManager.currentDraftId}
      setCurrentDraftId={draftsManager.setCurrentDraftId}
      editorMode={editorCore.editorMode}
      wysiwygRef={domRefs.wysiwygRef}
      isSyncingRef={domRefs.isSyncingRef}
      getMarked={getMarked}
      exportBackup={services.appBackup?.handleExportBackup ?? (() => {})}
      importBackup={services.appBackup?.handleImportBackup ?? (() => {})}
      confirmDialog={confirmDialog}
      notify={notify}
      setActiveModal={setActiveModal}
      t={t}
      drafts={draftsManager.drafts}
      deleteDraft={draftsManager.deleteDraft}
      toggleDraftStatus={draftsManager.toggleDraftStatus}
      editingPermlink={editorState.editingPermlink ?? null}
      setEditingPermlink={editorState.setEditingPermlink}
      setEditingOriginalTitle={editorState.setEditingOriginalTitle}
      setIsPubTitleManuallyEdited={services.publishingSuite?.setIsPubTitleManuallyEdited}
      setAllowTitleChangeInEdit={services.publishingSuite?.setAllowTitleChangeInEdit}
    />
  );
};

export const MentionsModalBridge: React.FC = () => {
  const { t } = useTranslation();
  const { editorState, editorCore, services } = useWorkspaceContext();
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const confirmDialog = useFeedbackStore((s) => s.confirmDialog);

  return (
    <MentionsModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      mentions={editorState.mentions}
      setMentions={editorState.setMentions}
      newMention={editorState.newMention}
      setNewMention={editorState.setNewMention}
      addMention={services.appPublishing?.addMention ?? (() => {})}
      insertAtCursor={editorCore.insertAtCursor}
      confirmDialog={confirmDialog}
      storageKey="steem_mentions_v2"
      t={t}
    />
  );
};

export const QueueModalBridge: React.FC = () => {
  const { t } = useTranslation();
  const { services } = useWorkspaceContext();
  const { publishingQueue } = services;
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const confirmDialog = useFeedbackStore((s) => s.confirmDialog);

  return (
    <QueueModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      queue={publishingQueue.queue}
      setQueue={publishingQueue.setQueue}
      publishFromQueue={publishingQueue.publishFromQueue}
      removeFromQueue={publishingQueue.removeFromQueue}
      rescheduleQueueItem={publishingQueue.rescheduleQueueItem}
      awaitingVaultIds={publishingQueue.awaitingVaultIds}
      onUnlockVault={() => setActiveModal('unlock-pin')}
      confirmDialog={confirmDialog}
      t={t}
    />
  );
};

export const TableImportModalBridge: React.FC = () => {
  const { t } = useTranslation();
  const { editorCore } = useWorkspaceContext();
  const setActiveModal = useModalStore((s) => s.setActiveModal);

  return (
    <TableImportModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      tableImportText={editorCore.tableOps.tableImportText}
      setTableImportText={editorCore.tableOps.setTableImportText}
      tableImportFormat={editorCore.tableOps.tableImportFormat}
      setTableImportFormat={editorCore.tableOps.setTableImportFormat}
      processTableImport={editorCore.tableOps.processTableImport}
      t={t}
    />
  );
};

export const VideoEmbedModalBridge: React.FC = () => {
  const { t } = useTranslation();
  const { editorCore } = useWorkspaceContext();
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const notify = useFeedbackStore((s) => s.notify);

  return (
    <VideoEmbedModal
      isOpen={true}
      onClose={() => setActiveModal(null)}
      insertAtCursor={editorCore.insertAtCursor}
      notify={notify}
      t={t}
    />
  );
};
