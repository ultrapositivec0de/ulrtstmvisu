import React, { useMemo } from 'react';
import { useWorkspaceContext } from '../../hooks/useWorkspaceContext';
import { useModalStore } from '../../store/modalStore';
import { AppModals, type AppModalsProps } from './AppModals';
import { GlobalOverlaysHost, type TableSelectorOverlayProps } from './GlobalOverlaysHost';

export type { TableSelectorOverlayProps };

export const AppModalsHost: React.FC = () => {
  const { auth, editorCore, typingSound } = useWorkspaceContext();

  const showTableSelector = useModalStore((s) => s.isTableSelectorOpen);
  const setShowTableSelector = useModalStore((s) => s.setIsTableSelectorOpen);

  // Only pass vault secrets & media API keys explicitly (never store in global UI stores).
  // Memoized on individual fields so unrelated workspace changes do not re-render AppModals.
  const vaultSecrets = useMemo<AppModalsProps>(
    () => ({
      vaultPin: auth.vaultPin,
      setVaultPin: auth.setVaultPin,
      initVault: auth.initVault,
      pexelsApiKey: auth.pexelsApiKey,
      setPexelsApiKey: auth.setPexelsApiKey,
      pixabayApiKey: auth.pixabayApiKey,
      setPixabayApiKey: auth.setPixabayApiKey,
      unsplashAccessKey: auth.unsplashAccessKey,
      setUnsplashAccessKey: auth.setUnsplashAccessKey,
    }),
    [
      auth.initVault,
      auth.pexelsApiKey,
      auth.pixabayApiKey,
      auth.setPexelsApiKey,
      auth.setPixabayApiKey,
      auth.setUnsplashAccessKey,
      auth.setVaultPin,
      auth.unsplashAccessKey,
      auth.vaultPin,
    ],
  );

  const tableSelector = useMemo<TableSelectorOverlayProps>(
    () => ({
      showTableSelector,
      setShowTableSelector,
      tableSelectorPos: editorCore.tableSelectorPos,
      tableImportFormat: editorCore.tableImportFormat,
      setTableImportFormat: editorCore.setTableImportFormat,
      insertAtCursor: editorCore.insertAtCursor,
    }),
    [
      editorCore.insertAtCursor,
      editorCore.setTableImportFormat,
      editorCore.tableImportFormat,
      editorCore.tableSelectorPos,
      setShowTableSelector,
      showTableSelector,
    ],
  );

  return (
    <>
      <AppModals {...vaultSecrets} />
      <GlobalOverlaysHost tableSelector={tableSelector} typingSound={typingSound} />
    </>
  );
};
