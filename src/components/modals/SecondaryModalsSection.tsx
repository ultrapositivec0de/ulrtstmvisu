import React, { useCallback } from 'react';
import { ModalSuspenseBoundary } from './ModalSuspenseBoundary';
import { useModalStore } from '../../store/modalStore';
import { useTranslation } from '../../hooks/useTranslation';
import {
  AboutModalBridge,
  DraftsModalBridge,
  HiddenWalletModalBridge,
  MentionsModalBridge,
  QueueModalBridge,
  QuickStyleMenuBridge,
  SplitPostModalBridge,
  TableImportModalBridge,
  TagGroupsModalBridge,
  TagPresetsModalBridge,
  TemplatesModalBridge,
  VideoEmbedModalBridge,
} from './bridges';

export interface SecondaryModalsSectionProps {
  lastActiveModalRef: React.MutableRefObject<string | null>;
}

export const SecondaryModalsSection: React.FC<SecondaryModalsSectionProps> = React.memo(
  ({ lastActiveModalRef }) => {
    const { t } = useTranslation();
    const activeModal = useModalStore((s) => s.activeModal);
    const setActiveModal = useModalStore((s) => s.setActiveModal);
    const isSMenuOpen = useModalStore((s) => s.isSMenuOpen);
    const setIsSMenuOpen = useModalStore((s) => s.setIsSMenuOpen);

    const returnFromPublishSubmodal = useCallback(() => {
      setActiveModal(lastActiveModalRef.current === 'publish' ? 'publish' : null);
    }, [lastActiveModalRef, setActiveModal]);

    const closeQuickStyleMenu = useCallback(() => {
      setIsSMenuOpen(false);
    }, [setIsSMenuOpen]);

    return (
      <>
        {activeModal === 'templates' && (
          <ModalSuspenseBoundary key="modal-templates" ariaLabel={t('loadingModal')}>
            <TemplatesModalBridge />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'tagPresets' && (
          <ModalSuspenseBoundary
            key="modal-tag-presets"
            ariaLabel={t('loadingModal')}
            onClose={returnFromPublishSubmodal}
          >
            <TagPresetsModalBridge onClose={returnFromPublishSubmodal} />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'splitPost' && (
          <ModalSuspenseBoundary key="modal-split-post" ariaLabel={t('loadingModal')}>
            <SplitPostModalBridge />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'drafts' && (
          <ModalSuspenseBoundary key="modal-drafts" ariaLabel={t('loadingModal')}>
            <DraftsModalBridge />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'mentions' && (
          <ModalSuspenseBoundary key="modal-mentions" ariaLabel={t('loadingModal')}>
            <MentionsModalBridge />
          </ModalSuspenseBoundary>
        )}

        {isSMenuOpen && (
          <ModalSuspenseBoundary
            key="modal-quick-style"
            ariaLabel={t('loadingModal')}
            onClose={closeQuickStyleMenu}
          >
            <QuickStyleMenuBridge onClose={closeQuickStyleMenu} />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'about' && (
          <ModalSuspenseBoundary key="modal-about" ariaLabel={t('loadingModal')}>
            <AboutModalBridge />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'tagGroups' && (
          <ModalSuspenseBoundary
            key="modal-tag-groups"
            ariaLabel={t('loadingModal')}
            onClose={returnFromPublishSubmodal}
          >
            <TagGroupsModalBridge onClose={returnFromPublishSubmodal} />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'queue' && (
          <ModalSuspenseBoundary key="modal-queue" ariaLabel={t('loadingModal')}>
            <QueueModalBridge />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'tableImport' && (
          <ModalSuspenseBoundary key="modal-table-import" ariaLabel={t('loadingModal')}>
            <TableImportModalBridge />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'videoEmbed' && (
          <ModalSuspenseBoundary key="modal-video-embed" ariaLabel={t('loadingModal')}>
            <VideoEmbedModalBridge />
          </ModalSuspenseBoundary>
        )}

        {activeModal === 'hiddenWallet' && (
          <ModalSuspenseBoundary key="modal-hidden-wallet" ariaLabel={t('loadingModal')}>
            <HiddenWalletModalBridge />
          </ModalSuspenseBoundary>
        )}
      </>
    );
  },
);

SecondaryModalsSection.displayName = 'SecondaryModalsSection';
