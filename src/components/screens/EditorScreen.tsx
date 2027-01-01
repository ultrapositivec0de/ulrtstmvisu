import React, { useMemo } from 'react';
import { cn } from '../../lib/utils';
import { Sidebar, type SidebarProps } from '../sidebar/Sidebar';
import { EditorPane, type EditorPaneProps } from '../editor/EditorPane';
import { PreviewPane } from '../editor/PreviewPane';
import { DesktopStatsFooter } from '../editor/StatusBar';
import { MobileBottomBar } from '../common/MobileBottomBar';
import { useTranslation } from '../../hooks/useTranslation';
import { useWorkspaceContext } from '../../hooks/useWorkspaceContext';
import {
  htmlToMarkdown,
  convertBareImageUrlsToMarkdown,
  isImageAndProxyUrl,
} from '../../lib/editorSync';
import {
  useAppUIStore,
  useModalStore,
  usePublishStore,
  useUiOverlayStore,
} from '../../store/index';

export interface EditorScreenProps {
  isVisible: boolean;
}

export const EditorScreen: React.FC<EditorScreenProps> = ({ isVisible }) => {
  const {
    auth,
    themeAndStyles,
    appUI,
    draftsManager,
    viewport,
    domRefs,
    editorState,
    floatingWidget,
    getSidebarMotionConfig,
    editorCore,
    services,
    typingSound,
    setIsAudioPresetsModalOpen,
    getMarked,
  } = useWorkspaceContext();

  const { lang, t } = useTranslation();
  const isEditorFullScreen = useAppUIStore((s) => s.isEditorFullScreen);
  const isFullScreen = useAppUIStore((s) => s.isFullScreen);
  const isSidebarOpen = useAppUIStore((s) => s.isSidebarOpen);
  const setIsSidebarOpen = useAppUIStore((s) => s.setIsSidebarOpen);
  const setSettingsTab = useAppUIStore((s) => s.setSettingsTab);
  const activeModal = useModalStore((s) => s.activeModal);
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const pubTitle = usePublishStore((s) => s.pubTitle);
  const setPubTitle = usePublishStore((s) => s.setPubTitle);
  const widgetPos = useUiOverlayStore((s) => s.widgetPos);

  const { gallery, appPublishing, TOOLS_MAP } = services;
  const {
    visualStyle,
    isDarkMode,
    neonTextColored,
    isSpacingMenuOpen,
    setIsSpacingMenuOpen,
    wysiwygSpacing,
    setWysiwygSpacing,
    editorFontSize,
    setEditorFontSize,
    toolbarIconSize,
    setToolbarIconSize,
    setNeonTextColored,
  } = themeAndStyles;
  const {
    performanceMode,
    setPerformanceMode,
    activeMobileTab,
    setActiveMobileTab,
    justInsertedUrl,
    setJustInsertedUrl,
    isLivePreviewEnabled,
    toggleLivePreview,
    syncScrollEnabled,
    setSyncScrollEnabled,
  } = editorState;
  const { vvHeight, viewportHeight, offsetTop, keyboardOffset, isKeyboardOpen } = viewport;

  const sidebarProps = useMemo<SidebarProps>(
    () => ({
      isGalleryCollapsed: gallery.isGalleryCollapsed,
      setIsGalleryCollapsed: gallery.setIsGalleryCollapsed,
      getSidebarMotionConfig,
      imageUploadAccount: gallery.imageUploadAccount,
      setImageUploadAccount: gallery.setImageUploadAccount,
      onSelectAccount: (user, type) => {
        auth.switchIdentity(user, type);
        gallery.setImageUploadAccount(type === 'VAULT' ? user : '');
      },
      galleryMode: gallery.galleryMode,
      toggleGalleryMode: gallery.toggleGalleryMode,
      galleryView: gallery.galleryView,
      setGalleryView: gallery.setGalleryView,
      gallerySearch: gallery.gallerySearch,
      setGallerySearch: gallery.setGallerySearch,
      filteredLocalImages: gallery.filteredLocalImages,
      localSort: gallery.localSort,
      setLocalSort: gallery.setLocalSort,
      images: gallery.images,
      setImages: gallery.setImages,
      toggleImageSelection: gallery.toggleImageSelection,
      moveImageLocal: gallery.moveImageLocal,
      deleteLocalImage: gallery.deleteLocalImage,
      filteredCachedImages: gallery.filteredCachedImages,
      cachedFilter: gallery.cachedFilter,
      setCachedFilter: gallery.setCachedFilter,
      cachedSort: gallery.cachedSort,
      setCachedSort: gallery.setCachedSort,
      selectedCachedUrls: gallery.selectedCachedUrls,
      toggleCachedSelection: gallery.toggleCachedSelection,
      selectAllCached: gallery.selectAllCached,
      clearCachedSelection: gallery.clearCachedSelection,
      deleteSingleCachedImage: gallery.deleteSingleCachedImage,
      deleteSelectedCachedImages: gallery.deleteSelectedCachedImages,
      insertImage: gallery.insertImage,
      insertExternalImage: gallery.insertExternalImage,
      uploadExternalImage: gallery.uploadExternalImage,
      insertGrid: gallery.insertGrid,
      isSearchingPexels: gallery.isSearchingPexels,
      pexelsResults: gallery.pexelsResults,
      setPexelsResults: gallery.setPexelsResults,
      pexelsPage: gallery.pexelsPage,
      handleExternalSearch: gallery.handleExternalSearch,
      pexelsApiKey: auth.pexelsApiKey,
      pixabayApiKey: auth.pixabayApiKey,
      unsplashAccessKey: auth.unsplashAccessKey,
      isTrafficOptimized: gallery.isTrafficOptimized,
      setIsTrafficOptimized: gallery.setIsTrafficOptimized,
      performanceMode,
      setPerformanceMode,
      pexelsSettings: gallery.pexelsSettings,
      setPexelsSettings: gallery.setPexelsSettings,
      isGallerySettingsCollapsed: gallery.isGallerySettingsCollapsed,
      setIsGallerySettingsCollapsed: gallery.setIsGallerySettingsCollapsed,
      gridLayout: gallery.gridLayout,
      setGridLayout: gallery.setGridLayout,
      gridWithCaptions: gallery.gridWithCaptions,
      setGridWithCaptions: gallery.setGridWithCaptions,
      singleCaptionAlign: gallery.singleCaptionAlign,
      setSingleCaptionAlign: gallery.setSingleCaptionAlign,
      isTextWrapEnabled: gallery.isTextWrapEnabled,
      setIsTextWrapEnabled: gallery.setIsTextWrapEnabled,
      isExifEnabled: gallery.isExifEnabled,
      setIsExifEnabled: gallery.setIsExifEnabled,
      imageInsertFormat: gallery.imageInsertFormat,
      setImageInsertFormat: gallery.setImageInsertFormat,
      isUploading: gallery.isUploading,
      fileInputRef: domRefs.fileInputRef,
      prepareGalleryUpload: gallery.prepareGalleryUpload,
      sourceInput: gallery.sourceInput,
      setSourceInput: gallery.setSourceInput,
      parseImages: gallery.parseImages,
    }),
    [auth, domRefs.fileInputRef, gallery, getSidebarMotionConfig, performanceMode, setPerformanceMode],
  );

  const editorPaneProps = useMemo<EditorPaneProps>(
    () => ({
      editorPaneRef: domRefs.editorPaneRef,
      editorRef: domRefs.editorRef,
      wysiwygRef: domRefs.wysiwygRef,
      isSyncingRef: domRefs.isSyncingRef,
      wysiwygLocalBackupTimeoutRef: domRefs.wysiwygLocalBackupTimeoutRef,
      wysiwygSyncTimeoutRef: domRefs.wysiwygSyncTimeoutRef,
      lastSyncContentRef: domRefs.lastSyncContentRef,
      fileInputRef: domRefs.fileInputRef,
      widgetRef: floatingWidget.widgetRef,
      scrollRef: domRefs.scrollRef,
      vvHeight,
      visualStyle,
      isDarkMode,
      editorMode: editorCore.modeManager.editorMode,
      typingSound,
      onOpenAudioPresetsModal: () => setIsAudioPresetsModalOpen(true),
      neonTextColored,
      isSpacingMenuOpen,
      wysiwygSpacing,
      editorFontSize,
      toolbarIconSize,
      activeTable: editorCore.tableOps.activeTable,
      tableRect: editorCore.tableOps.tableRect,
      isTableMenuExpanded: editorCore.tableOps.isTableMenuExpanded,
      isTableMenuPinned: editorCore.tableOps.isTableMenuPinned,
      images: gallery.images,
      justInsertedUrl,
      keyboardOffset,
      performanceMode,
      offsetTop,
      viewportHeight,
      isKeyboardOpen,
      drafts: draftsManager.drafts,
      saveDraft: appPublishing.saveDraft,
      handleSetEditorMode: editorCore.modeManager.handleSetEditorMode,
      handleExitReadingMode: editorCore.modeManager.handleExitReadingMode,
      toggleEditorFullScreen: appUI.toggleEditorFullScreen,
      setNeonTextColored,
      setIsSpacingMenuOpen,
      setWysiwygSpacing,
      setEditorFontSize,
      setToolbarIconSize,
      setIsTableMenuExpanded: editorCore.tableOps.setIsTableMenuExpanded,
      setIsTableMenuPinned: editorCore.tableOps.setIsTableMenuPinned,
      setJustInsertedUrl,
      saveCursorPosition: editorCore.modeManager.saveCursorPosition,
      handleEditorKeyDown: editorCore.editorEvents.handleEditorKeyDown,
      handleEditorScroll: editorCore.editorEvents.handleEditorScroll,
      showWidget: floatingWidget.showWidget,
      handleWysiwygBeforeInput: editorCore.editorEvents.handleWysiwygBeforeInput,
      handleWysiwygKeyDown: editorCore.editorEvents.handleWysiwygKeyDown,
      isImageAndProxyUrl,
      insertHtmlAtCursor: editorCore.editorFormat.insertHtmlAtCursor,
      updateContentFromWysiwyg: editorCore.wysiwygSync.updateContentFromWysiwyg,
      htmlToMarkdown,
      convertBareImageUrlsToMarkdown,
      getMarked,
      saveVisualSelection: editorCore.wysiwygSync.saveVisualSelection,
      updateWysiwygEmptyStatus: editorCore.wysiwygSync.updateWysiwygEmptyStatus,
      deleteActiveTableRow: editorCore.tableOps.deleteActiveTableRow,
      deleteActiveTableCol: editorCore.tableOps.deleteActiveTableCol,
      deleteActiveTable: editorCore.tableOps.deleteActiveTable,
      insertImage: gallery.insertImage,
      insertAtCursor: editorCore.editorFormat.insertAtCursor,
      handleWidgetAction: floatingWidget.handleWidgetAction,
      fmt: editorCore.editorFormat.fmt,
      fmtLine: editorCore.editorFormat.fmtLine,
      handleIndent: editorCore.editorFormat.handleIndent,
      handleLink: editorCore.editorFormat.handleLink,
      importTable: editorCore.tableOps.importTable,
      performUndo: editorCore.performUndo,
      performRedo: editorCore.performRedo,
      TOOLS_MAP,
      scrollCaretIntoView: editorCore.editorEvents.scrollCaretIntoView,
      uploadImageFiles: gallery.uploadImageFiles,
      prepareGalleryUpload: gallery.prepareGalleryUpload,
    }),
    [
      TOOLS_MAP,
      appPublishing.saveDraft,
      appUI.toggleEditorFullScreen,
      domRefs,
      draftsManager.drafts,
      editorCore,
      editorFontSize,
      floatingWidget,
      gallery,
      getMarked,
      isDarkMode,
      isKeyboardOpen,
      isSpacingMenuOpen,
      justInsertedUrl,
      keyboardOffset,
      neonTextColored,
      offsetTop,
      performanceMode,
      setEditorFontSize,
      setIsAudioPresetsModalOpen,
      setIsSpacingMenuOpen,
      setJustInsertedUrl,
      setNeonTextColored,
      setToolbarIconSize,
      setWysiwygSpacing,
      toolbarIconSize,
      typingSound,
      viewportHeight,
      visualStyle,
      vvHeight,
      wysiwygSpacing,
    ],
  );

  return (
    <>
      <div className={cn('flex-1 overflow-hidden flex', !isVisible && 'hidden')}>
        <Sidebar {...sidebarProps} />

        <main
          className="flex-1 flex flex-col min-w-0 bg-[var(--bg-main)] relative transition-all"
          style={{
            paddingBottom: (isEditorFullScreen || isFullScreen) ? '0px' : 'var(--app-content-bottom-padding, 0px)',
          }}
        >
          <div className="flex-1 flex overflow-hidden">
            <EditorPane {...editorPaneProps} />

            <PreviewPane
              editorMode={editorCore.editorMode}
              previewRef={domRefs.previewRef}
              previewPaneRef={domRefs.previewPaneRef}
              activeMobileTab={activeMobileTab}
              isLivePreviewEnabled={isLivePreviewEnabled}
              isFullScreen={isFullScreen}
              toggleLivePreview={toggleLivePreview}
              syncScrollEnabled={syncScrollEnabled}
              setSyncScrollEnabled={setSyncScrollEnabled}
              toggleFullScreen={appUI.toggleFullScreen}
              widgetPos={widgetPos}
              lang={lang}
              t={t}
            />
          </div>

          <DesktopStatsFooter
            t={t}
            visualStyle={visualStyle as any}
            isDarkMode={isDarkMode}
            isEditorFullScreen={isEditorFullScreen}
            isFullScreen={isFullScreen}
          />
        </main>
      </div>

      {isVisible && (
        <MobileBottomBar
          isEditorFullScreen={isEditorFullScreen}
          isFullScreen={isFullScreen}
          isKeyboardOpen={isKeyboardOpen}
          activeMobileTab={activeMobileTab}
          setActiveMobileTab={setActiveMobileTab}
          editorMode={editorCore.editorMode}
          onSetEditorMode={editorCore.handleSetEditorMode}
          onExitReadingMode={editorCore.handleExitReadingMode}
          visualStyle={visualStyle as any}
          pubTitle={pubTitle}
          setPubTitle={setPubTitle}
          activeModal={activeModal}
          setActiveModal={setActiveModal}
          isSidebarOpen={isSidebarOpen}
          setIsSidebarOpen={setIsSidebarOpen}
          setSettingsTab={setSettingsTab}
          t={t}
        />
      )}

      <input
        type="file"
        ref={domRefs.fileInputRef}
        className="hidden"
        accept="image/*"
        multiple
        onChange={gallery.handleFileUpload}
      />
    </>
  );
};
