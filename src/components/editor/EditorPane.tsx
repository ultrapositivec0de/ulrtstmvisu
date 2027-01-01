import React from 'react';
import { cn } from '../../lib/utils';
import { useEditorStore } from '../../store';
import { useDeviceStore } from '../../store/deviceStore';
import { useAppUIStore } from '../../store/appUIStore';
import { useModalStore } from '../../store/modalStore';
import { useEditorUiStore } from '../../store/editorUiStore';
import { usePublishStore } from '../../store/publishStore';
import { useFeedbackStore } from '../../store/feedbackStore';
import { useUiOverlayStore } from '../../store/uiOverlayStore';
import { useTranslation } from '../../hooks/useTranslation';
import { CodeEditor } from '../CodeEditor';
import { MobileStatsBar } from './StatusBar';
import { EditorTopBar } from './EditorTopBar';
import { TamedWidget } from './TamedWidget';
import { TableFloatingActionMenu } from './TableFloatingActionMenu';
import { MiniGalleryStrip } from './MiniGalleryStrip';
import { WysiwygCanvas } from './WysiwygCanvas';
import { EditorPaneProps, getEditorBottomClearanceValue, getEditorBottomSpacingClass } from './editorPaneTypes';
import { useEditorDropUpload } from '../../hooks/editor/events/useEditorDropUpload';
import { saveEditorScroll } from '../../services/editor/editorPersistence';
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
  prepareGalleryUpload,
  editorPaneRef,
  editorRef,
  wysiwygRef,
  isSyncingRef,
  fileInputRef,
  widgetRef,
  scrollRef,
  vvHeight,
  visualStyle,
  isDarkMode,
  editorMode,
  neonTextColored,
  isSpacingMenuOpen,
  wysiwygSpacing,
  editorFontSize,
  toolbarIconSize,
  activeTable,
  tableRect,
  isTableMenuExpanded,
  isTableMenuPinned,
  images,
  keyboardOffset,
  performanceMode,
  offsetTop,
  viewportHeight,
  isKeyboardOpen,
  drafts,
  saveDraft,
  handleSetEditorMode,
  handleExitReadingMode,
  toggleEditorFullScreen,
  setNeonTextColored,
  setIsSpacingMenuOpen,
  setWysiwygSpacing,
  setEditorFontSize,
  setToolbarIconSize,
  setIsTableMenuExpanded,
  setIsTableMenuPinned,
  saveCursorPosition,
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
  saveVisualSelection,
  updateWysiwygEmptyStatus,
  deleteActiveTableRow,
  deleteActiveTableCol,
  deleteActiveTable,
  insertImage,
  insertAtCursor,
  handleWidgetAction,
  fmt,
  fmtLine,
  handleIndent,
  handleLink,
  importTable,
  performUndo,
  performRedo,
  TOOLS_MAP,
}) => {
  const { t } = useTranslation();
  const isMobileLayout = useDeviceStore((s) => s.isMobileLayout);

  const isEditorFullScreen = useAppUIStore((s) => s.isEditorFullScreen);
  const isFullScreen = useAppUIStore((s) => s.isFullScreen);
  const isSidebarOpen = useAppUIStore((s) => s.isSidebarOpen);
  const activeModal = useModalStore((s) => s.activeModal);

  const activeMobileTab = useEditorUiStore((s) => s.activeMobileTab);
  const onDemandSyncEnabled = useEditorUiStore((s) => s.onDemandSyncEnabled);
  const setOnDemandSyncEnabled = useEditorUiStore((s) => s.setOnDemandSyncEnabled);
  const isMiniGalleryOpen = useEditorUiStore((s) => s.isMiniGalleryOpen);
  const setIsMiniGalleryOpen = useEditorUiStore((s) => s.setIsMiniGalleryOpen);
  const setIsEditorFocused = useEditorUiStore((s) => s.setIsEditorFocused);

  const pubTitle = usePublishStore((s) => s.pubTitle);
  const setPubTitle = usePublishStore((s) => s.setPubTitle);
  const pubTags = usePublishStore((s) => s.pubTags);
  const setPubTags = usePublishStore((s) => s.setPubTags);

  const notify = useFeedbackStore((s) => s.notify);
  const confirmDialog = useFeedbackStore((s) => s.confirmDialog);

  const widgetPos = useUiOverlayStore((s) => s.widgetPos);
  const setIsWidgetVisible = useUiOverlayStore((s) => s.setIsWidgetVisible);

  const isLivePreviewEnabled = useEditorStore((s) => s.isLivePreviewEnabled);
  const toggleLivePreview = useEditorStore((s) => s.toggleLivePreview);
  const beautifyEnabled = useEditorStore((s) => s.beautifyEnabled);
  const setBeautifyEnabled = useEditorStore((s) => s.setBeautifyEnabled);

  const [isTOCOpen, setIsTOCOpen] = React.useState(false);
  const [isSourceDrawerOpen, setIsSourceDrawerOpen] = React.useState(false);

  const scrollSaveTimeoutRef = React.useRef<any>(null);
  React.useEffect(() => {
    return () => {
      if (scrollSaveTimeoutRef.current) {
        clearTimeout(scrollSaveTimeoutRef.current);
        scrollSaveTimeoutRef.current = null;
      }
    };
  }, []);
  const handleWysiwygScroll = React.useCallback(() => {
    if (scrollSaveTimeoutRef.current) clearTimeout(scrollSaveTimeoutRef.current);
    scrollSaveTimeoutRef.current = setTimeout(() => {
      if (wysiwygRef.current) {
        saveEditorScroll(wysiwygRef.current.scrollTop);
      }
    }, 250);
  }, [wysiwygRef]);

  const bottomSpacingClass = getEditorBottomSpacingClass(isKeyboardOpen, widgetPos, isEditorFullScreen, isFullScreen);
  const editorBottomClearance = getEditorBottomClearanceValue({
    isKeyboardOpen,
    isMobileLayout,
    widgetPos,
    isEditorFullScreen,
    isFullScreen,
  });

  React.useEffect(() => {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.style.setProperty('--editor-bottom-clearance', editorBottomClearance);
    }
  }, [editorBottomClearance]);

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
      style={
        isEditorFullScreen
          ? {
              height: vvHeight ? `${vvHeight}px` : '100dvh',
              paddingTop: 'env(safe-area-inset-top, 0px)',
              paddingLeft: 'env(safe-area-inset-left, 0px)',
              paddingRight: 'env(safe-area-inset-right, 0px)',
              paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + var(--browser-bottom-inset, 0px))',
              ['--editor-bottom-clearance' as any]: editorBottomClearance,
            }
          : {
              ['--editor-bottom-clearance' as any]: editorBottomClearance,
            }
      }
      className={cn(
        'flex-1 flex flex-col min-w-0 border-r border-[var(--border-color)] transition-all relative',
        isMobileLayout && activeMobileTab !== 'editor' && editorMode !== 'reading' ? 'hidden' : 'flex',
        isEditorFullScreen && 'bg-[var(--bg-main)] p-0 fixed inset-0 z-[250]',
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
        isLivePreviewEnabled={isLivePreviewEnabled}
        toggleLivePreview={toggleLivePreview}
        beautifyEnabled={beautifyEnabled}
        setBeautifyEnabled={setBeautifyEnabled}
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
        performUndo={performUndo}
        performRedo={performRedo}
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
            'flex-1 w-full bg-transparent text-base outline-none resize-none custom-scrollbar editor-font overscroll-contain',
            visualStyle === 'neon' && neonTextColored ? 'text-cyan-400 font-normal' : 'text-[var(--text-secondary)]',
            beautifyEnabled ? 'px-4 lg:px-8 pt-4 lg:pt-6 max-w-[min(100%,var(--read-measure,72ch))] mx-auto selection:bg-[rgb(var(--accent-color)/0.3)]' : 'px-3 pt-3 lg:px-6 lg:pt-6',
            bottomSpacingClass,
          )}
          style={{ paddingBottom: editorBottomClearance }}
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
                  t('docReaderSaveCurrentTitle'),
                );
                if (shouldSave) {
                  if (saveDraft) saveDraft('working');
                  notify(t('docReaderSavedToDraftsNotify'), 'success');
                } else {
                  const confirmOverwrite = await confirmDialog(
                    t('docReaderConfirmOverwritePrompt'),
                    t('docReaderConfirmOverwriteTitle'),
                  );
                  if (!confirmOverwrite) return;
                }
              }

              setPubTitle(newTitle);
              setPubTags(newTags);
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
            beautifyEnabled={beautifyEnabled}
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
          beautifyEnabled={beautifyEnabled}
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
        onUploadMore={() => {
          prepareGalleryUpload?.();
          fileInputRef.current?.click();
        }}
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
          fmt={fmt}
          fmtLine={fmtLine}
          handleIndent={handleIndent}
          handleLink={handleLink}
          importTable={importTable}
          insertAtCursor={insertAtCursor}
          performUndo={performUndo}
          performRedo={performRedo}
          performanceMode={performanceMode}
          editorPaneRef={editorPaneRef}
          widgetRef={widgetRef}
          toolbarIconSize={toolbarIconSize}
          offsetTop={offsetTop}
          viewportHeight={viewportHeight}
          isKeyboardOpen={isKeyboardOpen}
          scrollRef={scrollRef}
          handleWidgetAction={handleWidgetAction}
        />
      )}
    </div>
  );
};

export default EditorPane;
