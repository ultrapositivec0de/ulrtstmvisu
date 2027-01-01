import React from 'react';
import { m, AnimatePresence } from 'motion/react';
import { X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { AccountPromptModal } from './AccountPromptModal';
import { NotificationToast } from '../common/NotificationToast';
import { TableSelectorPopup } from '../editor/TableSelectorPopup';
import { SystemDialogModal } from './SystemDialogModal';
import { ImageLightboxModal } from '../common/ImageLightboxModal';
import { ImageFormatGuardModal } from '../gallery/ImageFormatGuardModal';
import { createRetryableLazy, ModalSuspenseBoundary } from './ModalSuspenseBoundary';
import { loadAudioPresetsModal, loadImageOptimizerModal } from './modalLoaders';
import { useImageOptimizerStore } from '../../store/imageOptimizerStore';
import { useAuthSessionStore } from '../../store/authSessionStore';
import { usePublishStore } from '../../store/publishStore';
import { useFeedbackStore } from '../../store/feedbackStore';
import { useNotificationsStore } from '../../store/notificationsStore';
import { useModalStore } from '../../store/modalStore';
import { useAppUIStore } from '../../store/appUIStore';
import { useEditorUiStore } from '../../store/editorUiStore';
import { useTranslation } from '../../hooks/useTranslation';

const LazyAudioPresetsModal = createRetryableLazy(loadAudioPresetsModal);
const LazyImageOptimizerModal = createRetryableLazy(loadImageOptimizerModal);

export interface TableSelectorOverlayProps {
  showTableSelector: boolean;
  setShowTableSelector: (show: boolean) => void;
  tableSelectorPos: { x: number; y: number; direction: 'up' | 'down' } | null;
  tableImportFormat: 'markdown' | 'html';
  setTableImportFormat: (format: 'markdown' | 'html') => void;
  insertAtCursor: (text: string, selectionMode?: 'end' | 'select') => void;
}

export interface GlobalOverlaysHostProps {
  tableSelector: TableSelectorOverlayProps;
  typingSound: {
    settings: any;
    activePreset: any;
    allPresets: any[];
    volume: number;
    favoritePresetIds: string[];
    toggleEnabled: () => void;
    setVolume: (v: number) => void;
    setActivePreset: (id: string) => void;
    toggleFavoritePreset: (id: string) => void;
    addCustomPreset: (json: unknown) => { success: boolean; error?: string; preset?: any };
    deleteCustomPreset: (id: string) => void;
    previewPreset: (preset: any) => void;
    updateSettings: (updater: (prev: any) => any) => void;
    ensurePresetsLoaded?: () => Promise<unknown>;
  };
}

export const GlobalOverlaysHost: React.FC<GlobalOverlaysHostProps> = ({
  tableSelector,
  typingSound,
}) => {
  const { t } = useTranslation();

  const activeModal = useModalStore((s) => s.activeModal);
  const isAudioPresetsModalOpen = useModalStore((s) => s.isAudioPresetsModalOpen);
  const setIsAudioPresetsModalOpen = useModalStore((s) => s.setIsAudioPresetsModalOpen);

  React.useEffect(() => {
    if (isAudioPresetsModalOpen && typingSound.ensurePresetsLoaded) {
      void typingSound.ensurePresetsLoaded();
    }
  }, [isAudioPresetsModalOpen, typingSound]);

  const showAccountPrompt = useAuthSessionStore((s) => s.showAccountPrompt);
  const setShowAccountPrompt = useAuthSessionStore((s) => s.setShowAccountPrompt);
  const username = useAuthSessionStore((s) => s.username);
  const setUsername = useAuthSessionStore((s) => s.setUsername);

  const autoInbox = usePublishStore((s) => s.autoInbox);
  const setAutoInbox = usePublishStore((s) => s.handleSetAutoInbox);

  const pubLog = useFeedbackStore((s) => s.pubLog);
  const setPubLog = useFeedbackStore((s) => s.setPubLog);
  const clearPubLogTimer = useFeedbackStore((s) => s.clearPubLogTimer);
  const systemDialog = useFeedbackStore((s) => s.systemDialog);
  const setSystemDialog = useFeedbackStore((s) => s.setSystemDialog);

  const showNotificationPopup = useNotificationsStore((s) => s.showNotificationPopup);
  const setShowNotificationPopup = useNotificationsStore((s) => s.setShowNotificationPopup);
  const setNotifications = useNotificationsStore((s) => s.setNotifications);

  const setActiveView = useAppUIStore((s) => s.setActiveView);
  const setTargetReaderPost = useEditorUiStore((s) => s.setTargetReaderPost);
  const isOptimizerOpen = useImageOptimizerStore((s) => s.isOpen);

  return (
    <>
      {/* Account Prompt Modal */}
      <AccountPromptModal
        showAccountPrompt={showAccountPrompt}
        setShowAccountPrompt={setShowAccountPrompt}
        username={username}
        setUsername={setUsername}
        autoInbox={autoInbox}
        setAutoInbox={setAutoInbox}
        t={t}
      />

      {/* Operation Status Toast (Published, Uploaded, Saved, Error, Loading) */}
      <AnimatePresence>
        {pubLog.msg && activeModal !== 'publish' && (
          <m.div
            key="pub-log-status-toast"
            role={pubLog.type === 'error' ? 'alert' : 'status'}
            aria-live={pubLog.type === 'error' ? 'assertive' : 'polite'}
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className={cn(
              'fixed z-[260] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold border-2 flex items-center gap-3 shrink-0 pointer-events-auto shadow-2xl backdrop-blur-dynamic',
              'left-3 right-3 sm:left-auto sm:right-6 max-w-sm sm:max-w-md w-auto',
              pubLog.type === 'success' && 'bg-[var(--modal-bg)] border-emerald-500 text-emerald-500 shadow-emerald-950/30',
              pubLog.type === 'error' && 'bg-[var(--modal-bg)] border-rose-500 text-rose-500 shadow-rose-950/30',
              pubLog.type === 'loading' && 'bg-[var(--modal-bg)] border-cyan-500 text-cyan-500 shadow-cyan-950/30',
            )}
            style={{
              top: 'calc(var(--header-height, 3.5rem) + env(safe-area-inset-top, 0px) + 0.75rem)',
            }}
          >
            {pubLog.type === 'loading' && (
              <Loader2 size={16} className="animate-spin text-cyan-400 shrink-0" />
            )}
            {pubLog.type === 'success' && (
              <CheckCircle size={16} className="text-emerald-400 shrink-0" />
            )}
            {pubLog.type === 'error' && (
              <AlertCircle size={16} className="text-rose-400 shrink-0" />
            )}
            <span className="flex-1 min-w-0 break-words leading-tight">{pubLog.msg}</span>
            <button
              type="button"
              onClick={() => {
                clearPubLogTimer();
                setPubLog({ msg: '', type: null });
              }}
              className="p-1 hover:bg-[var(--bg-card)] rounded-full transition-colors text-[var(--text-muted)] hover:text-[var(--text-main)] shrink-0 cursor-pointer"
              aria-label={t('closeNotificationAria')}
              title={t('closeNotificationAria')}
            >
              <X size={15} />
            </button>
          </m.div>
        )}
      </AnimatePresence>

      {/* Inbox Notification Toast */}
      <NotificationToast
        showNotificationPopup={showNotificationPopup}
        setShowNotificationPopup={setShowNotificationPopup}
        setActiveView={setActiveView}
        setNotifications={setNotifications}
        setTargetReaderPost={setTargetReaderPost}
      />

      {/* Table Dimension Selector Popup */}
      <TableSelectorPopup
        showTableSelector={tableSelector.showTableSelector}
        setShowTableSelector={tableSelector.setShowTableSelector}
        tableSelectorPos={tableSelector.tableSelectorPos}
        tableImportFormat={tableSelector.tableImportFormat}
        setTableImportFormat={tableSelector.setTableImportFormat}
        insertAtCursor={tableSelector.insertAtCursor}
        t={t}
      />

      {/* Audio Typing Synth Presets Modal */}
      {isAudioPresetsModalOpen && (
        <ModalSuspenseBoundary ariaLabel={t('loadingModal')} onClose={() => setIsAudioPresetsModalOpen(false)}>
          <LazyAudioPresetsModal
            isOpen={isAudioPresetsModalOpen}
            onClose={() => setIsAudioPresetsModalOpen(false)}
            settings={typingSound.settings}
            activePreset={typingSound.activePreset}
            allPresets={typingSound.allPresets}
            volume={typingSound.volume}
            favoritePresetIds={typingSound.favoritePresetIds}
            toggleEnabled={typingSound.toggleEnabled}
            setVolume={typingSound.setVolume}
            setActivePreset={typingSound.setActivePreset}
            toggleFavoritePreset={typingSound.toggleFavoritePreset}
            addCustomPreset={typingSound.addCustomPreset}
            deleteCustomPreset={typingSound.deleteCustomPreset}
            previewPreset={typingSound.previewPreset}
            updateSettings={typingSound.updateSettings}
          />
        </ModalSuspenseBoundary>
      )}

      {/* System Dialog Confirmation / Input */}
      <AnimatePresence>
        {systemDialog && (
          <SystemDialogModal
            key="system-dialog-modal"
            systemDialog={systemDialog}
            setSystemDialog={setSystemDialog}
            t={t}
          />
        )}
      </AnimatePresence>

      {/* Global Image Lightbox Modal */}
      <ImageLightboxModal />

      {/* Pre-Upload Server Image Format Guard Modal */}
      <ImageFormatGuardModal />

      {/* Opt-In Image Compression & Crop Modal */}
      {isOptimizerOpen && (
        <ModalSuspenseBoundary ariaLabel={t('loadingModal')} onClose={() => useImageOptimizerStore.getState().finishOptimizer(null)}>
          <LazyImageOptimizerModal />
        </ModalSuspenseBoundary>
      )}
    </>
  );
};
