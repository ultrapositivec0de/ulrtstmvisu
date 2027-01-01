import React, { useCallback, useEffect, useRef } from 'react';
import { AnimatePresence } from 'motion/react';
import { useModalStore } from '../../store/modalStore';
import { useTranslation } from '../../hooks/useTranslation';
import { ModalSuspenseBoundary } from './ModalSuspenseBoundary';
import { SecondaryModalsSection } from './SecondaryModalsSection';
import { scheduleFrequentModalPreload } from './modalLoaders';
import {
  KeysModalBridge,
  PublishModalBridge,
  PwaFloatingBannerBridge,
  SettingsModalBridge,
  UnlockPinModalBridge,
  type VaultSecretsProps,
} from './bridges';

export type AppModalsProps = VaultSecretsProps;

export const AppModals: React.FC<AppModalsProps> = React.memo((secrets) => {
  const { t } = useTranslation();
  const activeModal = useModalStore((s) => s.activeModal);
  const setActiveModal = useModalStore((s) => s.setActiveModal);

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

  const closeKeysModal = useCallback(() => {
    setActiveModal(lastActiveModalRef.current === 'publish' ? 'publish' : null);
  }, [setActiveModal]);

  return (
    <>
      <AnimatePresence>
        {activeModal === 'unlock-pin' && (
          <ModalSuspenseBoundary key="modal-unlock-pin" ariaLabel={t('loadingModal')}>
            <UnlockPinModalBridge secrets={secrets} />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'keys' && (
          <ModalSuspenseBoundary
            key="modal-keys"
            ariaLabel={t('loadingModal')}
            onClose={closeKeysModal}
          >
            <KeysModalBridge secrets={secrets} onClose={closeKeysModal} />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'publish' && (
          <ModalSuspenseBoundary key="modal-publish" ariaLabel={t('loadingModal')}>
            <PublishModalBridge secrets={secrets} />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'settings' && (
          <ModalSuspenseBoundary key="modal-settings" ariaLabel={t('loadingModal')}>
            <SettingsModalBridge secrets={secrets} />
          </ModalSuspenseBoundary>
        )}

        <SecondaryModalsSection lastActiveModalRef={lastActiveModalRef} />
      </AnimatePresence>

      <PwaFloatingBannerBridge />
    </>
  );
});

AppModals.displayName = 'AppModals';
