import React, { useEffect, useState } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { X, Download, RefreshCw } from 'lucide-react';
import { createRetryableLazy, ModalSuspenseBoundary } from './ModalSuspenseBoundary';
import { loadPwaInstructionsModal } from './modalLoaders';
import { applySwUpdate } from '../../services/pwa/swBridge';
import { useNotificationsStore } from '../../store/notificationsStore';
import { useModalStore } from '../../store/modalStore';
import { useAppUIStore } from '../../store/appUIStore';
import { useDeviceStore } from '../../store/deviceStore';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useAuthSessionStore } from '../../store/authSessionStore';
import { useTranslation } from '../../hooks/useTranslation';

const PwaInstructionsModal = createRetryableLazy(loadPwaInstructionsModal);

export interface PwaFloatingBannerProps {
  isTauriEnv: () => boolean;
  isNeutralinoEnv: () => boolean;
  handleInstallPwa: () => void;
}

export const PwaFloatingBanner: React.FC<PwaFloatingBannerProps> = ({
  isTauriEnv,
  isNeutralinoEnv,
  handleInstallPwa,
}) => {
  const { t } = useTranslation();
  const showPwaBanner = useNotificationsStore((s) => s.showPwaBanner);
  const setShowPwaBanner = useNotificationsStore((s) => s.setShowPwaBanner);
  const isPwaInstalled = useNotificationsStore((s) => s.isPwaInstalled);
  const showPwaInstructionsModal = useNotificationsStore((s) => s.showPwaInstructionsModal);
  const setShowPwaInstructionsModal = useNotificationsStore((s) => s.setShowPwaInstructionsModal);
  const deferredPrompt = useNotificationsStore((s) => s.deferredPrompt);
  const swUpdateAvailable = useNotificationsStore((s) => s.swUpdateAvailable);
  const swWaitingWorker = useNotificationsStore((s) => s.swWaitingWorker);
  const setSwUpdateAvailable = useNotificationsStore((s) => s.setSwUpdateAvailable);

  const activeModal = useModalStore((s) => s.activeModal);
  const isSidebarOpen = useAppUIStore((s) => s.isSidebarOpen);
  const isEditorFullScreen = useAppUIStore((s) => s.isEditorFullScreen);
  const isFullScreen = useAppUIStore((s) => s.isFullScreen);
  const isMobileLayout = useDeviceStore((s) => s.isMobileLayout);
  const isKeyboardOpen = useDeviceStore((s) => s.isKeyboardOpen);
  const isInteractiveGuideEnabled = useOnboardingStore((s) => s.isInteractiveGuideEnabled);
  const suppressFloatingBanners = useAuthSessionStore((s) => s.showAccountPrompt);

  const [isPwaDwellReady, setIsPwaDwellReady] = useState(false);

  useEffect(() => {
    if (suppressFloatingBanners || !showPwaBanner || isPwaInstalled) {
      return;
    }
    const timer = setTimeout(() => {
      setIsPwaDwellReady(true);
    }, 6500);
    return () => clearTimeout(timer);
  }, [suppressFloatingBanners, showPwaBanner, isPwaInstalled]);

  const dismissBanner = () => {
    setShowPwaBanner(false);
    try {
      localStorage.setItem('steem_pwa_banner_dismissed', 'true');
    } catch {
      // ignore storage error
    }
  };

  return (
    <>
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
            <m.div
              key="pwa-floating-banner"
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16 }}
              className="fixed top-[calc(var(--header-height,3.5rem)+env(safe-area-inset-top,0px)+0.5rem)] bottom-auto left-3 right-3 mx-auto lg:top-auto lg:bottom-6 lg:left-auto lg:right-6 lg:mx-0 z-[165] max-w-sm"
            >
              <div className="p-3.5 bg-[var(--modal-bg)]/95 backdrop-blur-dynamic border border-cyan-500/30 rounded-2xl shadow-2xl shadow-cyan-950/30 flex flex-col gap-2.5">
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
                    onClick={dismissBanner}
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
                    onClick={dismissBanner}
                    className="py-2 px-3 bg-[var(--bg-card)]/80 hover:surface-card text-secondary text-xs font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    {t('pwaBannerDismiss')}
                  </button>
                </div>
              </div>
            </m.div>
          )}
      </AnimatePresence>

      <AnimatePresence>
        {swUpdateAvailable && swWaitingWorker && (
          <m.div
            key="pwa-update-available-banner"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="fixed bottom-[calc(var(--app-bottom-total,0px)+1rem)] left-3 right-3 mx-auto sm:left-auto sm:right-6 sm:mx-0 z-[170] max-w-sm"
          >
            <div className="p-3.5 bg-[var(--modal-bg)] border border-[var(--modal-border)] rounded-[var(--modal-radius,1rem)] shadow-[var(--modal-shadow)] flex flex-col gap-2.5">
              <div className="flex items-start gap-2.5">
                <div className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--accent)] shrink-0">
                  <RefreshCw size={16} aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-[var(--text-main)] leading-tight">
                    {t('pwaUpdateAvailableTitle')}
                  </h4>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                    {t('pwaUpdateAvailableDesc')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSwUpdateAvailable(false)}
                  aria-label={t('close')}
                  className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSwUpdateAvailable(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
                >
                  {t('pwaBannerDismiss')}
                </button>
                <button
                  type="button"
                  onClick={() => applySwUpdate(swWaitingWorker)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-on-accent hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <RefreshCw size={13} aria-hidden="true" />
                  {t('pwaUpdateNowBtn')}
                </button>
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      {showPwaInstructionsModal && (
        <ModalSuspenseBoundary ariaLabel={t('loadingModal')} onClose={() => setShowPwaInstructionsModal(false)}>
          <PwaInstructionsModal
            isOpen={true}
            onClose={() => setShowPwaInstructionsModal(false)}
            deferredPrompt={deferredPrompt}
            handleInstallPwa={handleInstallPwa}
            t={t}
          />
        </ModalSuspenseBoundary>
      )}
    </>
  );
};
