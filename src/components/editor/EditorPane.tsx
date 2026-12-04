import React from 'react';
import { cn } from '../../lib/utils';
import { useEditorStore } from '../../store';
import { useDeviceStore } from '../../store/deviceStore';
import { CodeEditor } from '../CodeEditor';
import { MobileStatsBar } from './StatusBar';
import { EditorTopBar } from './EditorTopBar';
import { TamedWidget } from './TamedWidget';
import { TableFloatingActionMenu } from './TableFloatingActionMenu';
import { MiniGalleryStrip } from './MiniGalleryStrip';
import { WysiwygCanvas } from './WysiwygCanvas';
import { EditorPaneProps, getEditorBottomSpacingClass } from './editorPaneTypes';
import { useEditorDropUpload } from '../../hooks/editor/events/useEditorDropUpload';
import { UploadCloud } from 'lucide-react';

export type { EditorPaneProps };

const LazyDocReaderContainer = React.lazy(() =>
  import('../docReader/DocReaderContainer').then((m) => ({ default: m.DocReaderContainer }))
);

export const EditorPane: React.FC<EditorPaneProps> = ({
  scrollCaretIntoView,
  typingSound,
  onOpenAudioPresetsModal,
  uploadImageFiles,
  editorPaneRef,
  editorRef,
  wysiwygRef,
  isSyncingRef,
  fileInputRef,
  isEditorFullScreen,
  vvHeight,
  activeMobileTab,
  visualStyle,
  isDarkMode,
  t,
  editorMode,
  isLivePreviewEnabled,
  onDemandSyncEnabled,
  beautifyEnabled,
  neonTextColored,
  isSpacingMenuOpen,
  wysiwygSpacing,
  editorFontSize,
  toolbarIconSize,
  activeTable,
  tableRect,
  isTableMenuExpanded,
  isTableMenuPinned,
  isMiniGalleryOpen,
  images,
  keyboardOffset,
  isFullScreen,
  widgetPos,
  isWidgetVisible,
  isWidgetMenuOpen,
  activeFormats,
  showMobileTools1,
  showMobileTools2,
  showMobileToolsOpen,
  activeModal,
  widgetNoBorder,
  performanceMode,
  floatingPos,
  widgetRef,
  offsetTop,
  viewportHeight,
  isKeyboardOpen,
  isSidebarOpen,
  scrollRef,
  lockedToolsWidth,
  enabledTools,
  menuDirection,
  widgetOpacity,
  lang,
  pubTitle,
  setPubTitle,
  pubTags,
  setPubTags,
  drafts,
  saveDraft,
  handleSetEditorMode,
  handleExitReadingMode,
  toggleEditorFullScreen,
  setOnDemandSyncEnabled,
  notify,
  toggleLivePreview,
  setBeautifyEnabled,
  setNeonTextColored,
  setIsSpacingMenuOpen,
  setWysiwygSpacing,
  setEditorFontSize,
  setToolbarIconSize,
  setIsTableMenuExpanded,
  setIsTableMenuPinned,
  setIsMiniGalleryOpen,
  setWidgetPos,
  setIsWidgetVisible,
  setIsWidgetMenuOpen,
  setShowMobileTools1,
  setShowMobileTools2,
  setShowMobileToolsOpen,
  setActiveModal,
  setSettingsTab,
  setLockedToolsWidth,
  setEnabledTools,
  setWidgetOpacity,
  setWidgetNoBorder,
  saveCursorPosition,
  setIsEditorFocused,
  handleEditorKeyDown,
  handleEditorScroll,
  showWidget,
  handleWysiwygBeforeInput,
  handleWysiwygKeyDown,
  isImageAndProxyUrl,
  insertHtmlAtCursor,
  updateContentFromWysiwyg,
  htmlToMarkdown,
  convertBareImageUrlsToMarkdown,
  getMarked,
  setContent,
  saveVisualSelection,
  updateWysiwygEmptyStatus,
  deleteActiveTableRow,
  deleteActiveTableCol,
  deleteActiveTable,
  insertImage,
  insertAtCursor,
  confirmDialog,
  handleWidgetAction,
  moveTool,
  toggleTool,
  fmt,
  fmtLine,
  handleIndent,
  handleLink,
  importTable,
  TOOLS_MAP
}) => {
  const isMobileLayout = useDeviceStore(s => s.isMobileLayout);
  const [isTOCOpen, setIsTOCOpen] = React.useState(false);
  const [isSourceDrawerOpen, setIsSourceDrawerOpen] = React.useState(false);

  const scrollSaveTimeoutRef = React.useRef<any>(null);
  const handleWysiwygScroll = React.useCallback(() => {
    if (scrollSaveTimeoutRef.current) clearTimeout(scrollSaveTimeoutRef.current);
    scrollSaveTimeoutRef.current = setTimeout(() => {
      if (wysiwygRef.current) {
        try {
          localStorage.setItem('steem_editor_scroll', String(wysiwygRef.current.scrollTop));
        } catch {
          /* ignore */
        }
      }
    }, 250);
  }, [wysiwygRef]);

  const storeIsLivePreviewEnabled = useEditorStore(s => s.isLivePreviewEnabled);
  const storeToggleLivePreview = useEditorStore(s => s.toggleLivePreview);
  const storeBeautifyEnabled = useEditorStore(s => s.beautifyEnabled);
  const storeSetBeautifyEnabled = useEditorStore(s => s.setBeautifyEnabled);
  const storeActiveFormats = useEditorStore(s => s.activeFormats);

  const effectiveIsLivePreview = isLivePreviewEnabled ?? storeIsLivePreviewEnabled;
  const effectiveToggleLivePreview = toggleLivePreview ?? storeToggleLivePreview;
  const effectiveBeautify = beautifyEnabled ?? storeBeautifyEnabled;
  const effectiveSetBeautify = setBeautifyEnabled ?? storeSetBeautifyEnabled;
  const effectiveActiveFormats = activeFormats ?? storeActiveFormats;
  const bottomSpacingClass = getEditorBottomSpacingClass(isKeyboardOpen, widgetPos, isEditorFullScreen, isFullScreen);

  const {
    isDragOverEditor,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useEditorDropUpload({
    editorMode,
    editorRef,
    wysiwygRef,
    uploadImageFiles,
    updateContentFromWysiwyg,
    notify,
    t,
  });

  return (
    <div
      ref={editorPaneRef}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={isEditorFullScreen ? {
        height: vvHeight ? `${vvHeight}px` : '100dvh',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingRight: 'env(safe-area-inset-right, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)'
      } : {}}
      className={cn(
        "flex-1 flex flex-col min-w-0 border-r border-[var(--border-color)] transition-all relative",
        (isMobileLayout && activeMobileTab !== 'editor' && editorMode !== 'reading') ? "hidden" : "flex",
        isEditorFullScreen && "bg-[var(--bg-main)] p-0 fixed inset-0 z-[250]"
      )}
    >
      {isDragOverEditor && editorMode !== 'reading' && (
        <div className="pointer-events-none absolute inset-3 z-[220] rounded-2xl border-2 border-dashed border-[var(--accent)] bg-[var(--modal-bg)]/85 backdrop-blur-sm flex flex-col items-center justify-center gap-2 text-center p-6">
          <UploadCloud size={32} className="text-[var(--accent)]" />
          <p className="text-sm font-bold text-[var(--text-main)]">{t('dropImageOverlayTitle')}</p>
          <p className="text-xs text-[var(--text-muted)]">{t('dropImageOverlayHint')}</p>
        </div>
      )}
      <MobileStatsBar visualStyle={visualStyle} isDarkMode={isDarkMode} t={t} />

      <EditorTopBar
        editorMode={editorMode}
        handleSetEditorMode={handleSetEditorMode}
        isTOCOpen={isTOCOpen}
        setIsTOCOpen={setIsTOCOpen}
        isSourceDrawerOpen={isSourceDrawerOpen}
        setIsSourceDrawerOpen={setIsSourceDrawerOpen}
        isEditorFullScreen={isEditorFullScreen}
        toggleEditorFullScreen={toggleEditorFullScreen}
        onDemandSyncEnabled={onDemandSyncEnabled}
        setOnDemandSyncEnabled={setOnDemandSyncEnabled}
        isLivePreviewEnabled={effectiveIsLivePreview}
        toggleLivePreview={effectiveToggleLivePreview}
        beautifyEnabled={effectiveBeautify}
        setBeautifyEnabled={effectiveSetBeautify}
        neonTextColored={neonTextColored}
        setNeonTextColored={setNeonTextColored}
        typingSound={typingSound}
        onOpenAudioPresetsModal={onOpenAudioPresetsModal}
        isSpacingMenuOpen={isSpacingMenuOpen}
        setIsSpacingMenuOpen={setIsSpacingMenuOpen}
        wysiwygSpacing={wysiwygSpacing}
        setWysiwygSpacing={setWysiwygSpacing}
        editorFontSize={editorFontSize}
        setEditorFontSize={setEditorFontSize}
        toolbarIconSize={toolbarIconSize}
        setToolbarIconSize={setToolbarIconSize}
        visualStyle={visualStyle}
        isDarkMode={isDarkMode}
        notify={notify}
        t={t}
      />

      {editorMode === 'markdown' ? (
        <CodeEditor
          id="main-editor"
          ref={editorRef}
          onDemandSyncEnabled={onDemandSyncEnabled}
          widgetPos={widgetPos}
          isKeyboardOpen={isKeyboardOpen}
          keyboardOffset={keyboardOffset}
          toolbarIconSize={toolbarIconSize}
          onChange={() => saveCursorPosition()}
          onSelect={() => saveCursorPosition()}
          onKeyUp={() => saveCursorPosition()}
          onClick={() => saveCursorPosition()}
          onScroll={handleEditorScroll}
          onFocus={() => {
            setIsEditorFocused(true);
            saveCursorPosition(true);
            if (widgetPos !== 'hidden') setIsWidgetVisible(true);
          }}
          onBlur={() => {
            saveCursorPosition(true);
            setTimeout(() => setIsEditorFocused(false), 200);
          }}
          onKeyDown={handleEditorKeyDown}
          onMouseUp={(e) => {
            saveCursorPosition();
            showWidget(e.clientX, e.clientY);
          }}
          className={cn(
            "flex-1 w-full bg-transparent text-base outline-none resize-none custom-scrollbar editor-font overscroll-contain",
            (visualStyle === 'neon' && neonTextColored) ? "text-cyan-400 font-normal" : "text-[var(--text-secondary)]",
            effectiveBeautify ? "px-4 lg:px-8 pt-4 lg:pt-6 max-w-[min(100%,var(--read-measure,72ch))] mx-auto selection:bg-[rgb(var(--accent-color)/0.3)]" : "px-3 pt-3 lg:px-6 lg:pt-6",
            bottomSpacingClass
          )}
          placeholder={t('placeholder')}
        />
      ) : editorMode === 'reading' ? (
        <React.Suspense fallback={null}>
          <LazyDocReaderContainer
            currentEditorContent={useEditorStore.getState().content}
            currentEditorTitle={pubTitle || ''}
            currentEditorTags={pubTags || ''}
            drafts={drafts || []}
            onLoadIntoEditor={async (newTitle, newTags, newContent) => {
              const currentContent = useEditorStore.getState().content || '';
              if (currentContent.trim() && currentContent !== newContent) {
                const shouldSave = await confirmDialog(
                  t('docReaderSaveCurrentPrompt'),
                  t('docReaderSaveCurrentTitle')
                );
                if (shouldSave) {
                  if (saveDraft) saveDraft('working');
                  notify(t('docReaderSavedToDraftsNotify'), "success");
                } else {
                  const confirmOverwrite = await confirmDialog(
                    t('docReaderConfirmOverwritePrompt'),
                    t('docReaderConfirmOverwriteTitle')
                  );
                  if (!confirmOverwrite) return;
                }
              }

              if (setPubTitle) setPubTitle(newTitle);
              if (setPubTags) setPubTags(newTags);
              useEditorStore.getState().setContent(newContent);
              if (handleExitReadingMode) handleExitReadingMode();
              else handleSetEditorMode('visual');
            }}
            onSwitchToEditMode={(mode) => {
              if (mode) handleSetEditorMode(mode);
              else if (handleExitReadingMode) handleExitReadingMode();
              else handleSetEditorMode('visual');
            }}
            onExitReadingMode={() => {
              if (handleExitReadingMode) handleExitReadingMode();
              else handleSetEditorMode('visual');
            }}
            isTOCOpen={isTOCOpen}
            setIsTOCOpen={setIsTOCOpen}
            isSourceDrawerOpen={isSourceDrawerOpen}
            setIsSourceDrawerOpen={setIsSourceDrawerOpen}
            isDarkMode={isDarkMode}
            visualStyle={visualStyle}
            editorFontSize={editorFontSize}
            wysiwygSpacing={wysiwygSpacing}
            beautifyEnabled={effectiveBeautify}
          />
        </React.Suspense>
      ) : (
        <WysiwygCanvas
          wysiwygRef={wysiwygRef}
          isSyncingRef={isSyncingRef}
          handleWysiwygBeforeInput={handleWysiwygBeforeInput}
          handleWysiwygKeyDown={handleWysiwygKeyDown}
          isImageAndProxyUrl={isImageAndProxyUrl}
          insertHtmlAtCursor={insertHtmlAtCursor}
          updateContentFromWysiwyg={updateContentFromWysiwyg}
          htmlToMarkdown={htmlToMarkdown}
          convertBareImageUrlsToMarkdown={convertBareImageUrlsToMarkdown}
          getMarked={getMarked}
          updateWysiwygEmptyStatus={updateWysiwygEmptyStatus}
          scrollCaretIntoView={scrollCaretIntoView}
          saveVisualSelection={saveVisualSelection}
          setIsEditorFocused={setIsEditorFocused}
          showWidget={showWidget}
          widgetPos={widgetPos}
          setIsWidgetVisible={setIsWidgetVisible}
          handleWysiwygScroll={handleWysiwygScroll}
          visualStyle={visualStyle}
          isDarkMode={isDarkMode}
          neonTextColored={neonTextColored}
          beautifyEnabled={effectiveBeautify}
          bottomSpacingClass={bottomSpacingClass}
          t={t}
        />
      )}

      <TableFloatingActionMenu
        activeTable={activeTable}
        tableRect={tableRect}
        editorPaneRef={editorPaneRef}
        isTableMenuPinned={isTableMenuPinned}
        setIsTableMenuPinned={setIsTableMenuPinned}
        isTableMenuExpanded={isTableMenuExpanded}
        setIsTableMenuExpanded={setIsTableMenuExpanded}
        deleteActiveTableRow={deleteActiveTableRow}
        deleteActiveTableCol={deleteActiveTableCol}
        deleteActiveTable={deleteActiveTable}
        editorMode={editorMode}
        activeModal={activeModal}
        isMiniGalleryOpen={isMiniGalleryOpen}
        t={t}
      />

      <MiniGalleryStrip
        isOpen={isMiniGalleryOpen}
        onClose={() => setIsMiniGalleryOpen(false)}
        images={images}
        onInsertImage={(url, name) => insertImage(url, name, 'plain')}
        onUploadMore={() => fileInputRef.current?.click()}
        isMobileLayout={isMobileLayout}
        isSidebarOpen={isSidebarOpen}
        isKeyboardOpen={isKeyboardOpen}
        keyboardOffset={keyboardOffset}
        isFullScreen={isFullScreen}
        isEditorFullScreen={isEditorFullScreen}
        widgetPos={widgetPos}
        activeModal={activeModal}
        editorMode={editorMode}
        t={t}
      />

      {editorMode !== 'reading' && (
        <TamedWidget
          toolsMap={TOOLS_MAP}
          widgetPos={widgetPos}
          setWidgetPos={setWidgetPos}
          isWidgetVisible={isWidgetVisible}
          setIsWidgetVisible={setIsWidgetVisible}
          isWidgetMenuOpen={isWidgetMenuOpen}
          setIsWidgetMenuOpen={setIsWidgetMenuOpen}
          editorMode={editorMode}
          activeFormats={effectiveActiveFormats}
          fmt={fmt}
          fmtLine={fmtLine}
          handleIndent={handleIndent}
          handleLink={handleLink}
          importTable={importTable}
          showMobileTools1={showMobileTools1}
          setShowMobileTools1={setShowMobileTools1}
          showMobileTools2={showMobileTools2}
          setShowMobileTools2={setShowMobileTools2}
          setShowMobileToolsOpen={setShowMobileToolsOpen}
          showMobileToolsOpen={showMobileToolsOpen}
          setActiveModal={setActiveModal}
          setSettingsTab={setSettingsTab}
          insertAtCursor={insertAtCursor}
          editorRef={editorRef}
          wysiwygRef={wysiwygRef}
          isSyncingRef={isSyncingRef}
          getMarked={getMarked}
          setContent={setContent}
          confirmDialog={confirmDialog}
          updateWysiwygEmptyStatus={updateWysiwygEmptyStatus}
          activeModal={activeModal}
          isEditorFullScreen={isEditorFullScreen}
          isFullScreen={isFullScreen}
          widgetNoBorder={widgetNoBorder}
          performanceMode={performanceMode}
          floatingPos={floatingPos}
          editorPaneRef={editorPaneRef}
          widgetRef={widgetRef}
          toolbarIconSize={toolbarIconSize}
          offsetTop={offsetTop}
          viewportHeight={viewportHeight}
          isKeyboardOpen={isKeyboardOpen}
          isSidebarOpen={isSidebarOpen}
          scrollRef={scrollRef}
          lockedToolsWidth={lockedToolsWidth}
          setLockedToolsWidth={setLockedToolsWidth}
          enabledTools={enabledTools}
          setEnabledTools={setEnabledTools}
          handleWidgetAction={handleWidgetAction}
          menuDirection={menuDirection}
          widgetOpacity={widgetOpacity}
          setWidgetOpacity={setWidgetOpacity}
          setWidgetNoBorder={setWidgetNoBorder}
          lang={lang}
          moveTool={moveTool}
          toggleTool={toggleTool}
          t={t}
        />
      )}
    </div>
  );
};

export default EditorPane;
