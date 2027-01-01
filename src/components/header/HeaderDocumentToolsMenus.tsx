import React from 'react';
import {
  Layers,
  FileDown,
  FilePlus,
  Save,
  CheckCircle,
  FileUp,
  Download,
  List as ListIcon,
  FolderOpen,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { IconButton } from '../common/IconButton';
import { useEditorStore, useHistoryStore } from '../../store';
import { clearVisualHtmlBackup } from '../../services/editor/editorPersistence';
import { parseMarkdownDocument } from '../../utils/yamlFrontmatter';
import {
  getModalPreloadHandlers,
  loadDraftsModal,
  loadQueueModal,
  loadSplitPostModal,
} from '../modals/modalLoaders';
import type { ModalType } from '../../store/modalStore';
import type { TranslationKey } from '../../locales';
import type { Beneficiary } from '../../types';

interface HeaderDocumentToolsMenusProps {
  isHeaderCompact: boolean;
  editorMode: string;
  showMobileTools1: boolean;
  setShowMobileTools1: (open: boolean) => void;
  showMobileTools2: boolean;
  setShowMobileTools2: (open: boolean) => void;
  setShowMobileToolsOpen: (open: boolean) => void;
  setShowNotificationList: (show: boolean) => void;
  setShowLangMenu: (show: boolean) => void;
  setActiveModal: (modal: ModalType) => void;
  downloadFile: () => void;
  saveDraft: () => void;
  isPwaInstalled: boolean;
  handleInstallPwa: () => void;
  isTauriEnv: () => boolean;
  isNeutralinoEnv: () => boolean;
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  isSyncingRef: React.MutableRefObject<boolean>;
  getMarked: () => { parse: (src: string) => Promise<string> | string } | null;
  setContent: (content: string) => void;
  setPubTitle: (t: string) => void;
  setPubTags: (t: string) => void;
  setCurrentDraftId: (id: string | null) => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  updateWysiwygEmptyStatus: (el?: HTMLDivElement | null) => void;
  editingPermlink?: string | null;
  setEditingPermlink?: (p: string | null) => void;
  setEditingOriginalTitle?: (t: string | null) => void;
  setIsPubTitleManuallyEdited?: (v: boolean) => void;
  setAllowTitleChangeInEdit?: (v: boolean) => void;
  setBeneficiaries?: (b: Beneficiary[]) => void;
  notify?: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: TranslationKey) => string;
}

export const HeaderDocumentToolsMenus: React.FC<HeaderDocumentToolsMenusProps> = ({
  isHeaderCompact,
  editorMode,
  showMobileTools1,
  setShowMobileTools1,
  showMobileTools2,
  setShowMobileTools2,
  setShowMobileToolsOpen,
  setShowNotificationList,
  setShowLangMenu,
  setActiveModal,
  downloadFile,
  saveDraft,
  isPwaInstalled,
  handleInstallPwa,
  isTauriEnv,
  isNeutralinoEnv,
  editorRef,
  wysiwygRef,
  isSyncingRef,
  getMarked,
  setContent,
  setPubTitle,
  setPubTags,
  setCurrentDraftId,
  confirmDialog,
  updateWysiwygEmptyStatus,
  editingPermlink,
  setEditingPermlink,
  setEditingOriginalTitle,
  setIsPubTitleManuallyEdited,
  setAllowTitleChangeInEdit,
  setBeneficiaries,
  notify,
  t,
}) => {
  const handleImportMarkdownFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const rawText = (ev.target?.result as string) || '';
      const parsed = parseMarkdownDocument(rawText);
      const currentContent = useEditorStore.getState().content;
      const importedBody = parsed.body;
      const newContent = currentContent ? currentContent + '\n\n' + importedBody : importedBody;

      if (!currentContent.trim()) {
        const fallbackTitle = f.name.replace(/\.[^/.]+$/, '');
        if (parsed.meta.title) {
          setPubTitle(parsed.meta.title);
          setIsPubTitleManuallyEdited?.(true);
        } else if (parsed.hasFrontmatter && fallbackTitle) {
          setPubTitle(fallbackTitle);
        }
        if (parsed.meta.tags && parsed.meta.tags.length > 0) {
          setPubTags(parsed.meta.tags.join(' '));
        }
        if (parsed.meta.beneficiaries && parsed.meta.beneficiaries.length > 0 && setBeneficiaries) {
          setBeneficiaries(parsed.meta.beneficiaries);
        }
      } else {
        if (parsed.meta.tags && parsed.meta.tags.length > 0) {
          setPubTags(parsed.meta.tags.join(' '));
        }
        if (parsed.meta.title) {
          setPubTitle(parsed.meta.title);
          setIsPubTitleManuallyEdited?.(true);
        }
        if (parsed.meta.beneficiaries && parsed.meta.beneficiaries.length > 0 && setBeneficiaries) {
          setBeneficiaries(parsed.meta.beneficiaries);
        }
      }

      if (parsed.hasFrontmatter || (parsed.meta.tags && parsed.meta.tags.length > 0)) {
        notify?.(t('frontmatterImportedNotify'), 'success');
      }

      const prevState = useEditorStore.getState();
      useHistoryStore.getState().pushSnapshot(
        {
          content: currentContent,
          cursorStart: prevState.selectionStart ?? undefined,
          cursorEnd: prevState.selectionEnd ?? undefined,
          mode: editorMode === 'visual' ? 'visual' : 'markdown',
        },
        true,
      );

      useEditorStore.setState({ content: newContent });

      if (editorMode === 'markdown' && editorRef.current) {
        editorRef.current.value = newContent;
        editorRef.current.dispatchEvent(new Event('input', { bubbles: true }));
      } else if (editorMode === 'visual') {
        setContent(newContent);
        if (wysiwygRef.current) {
          isSyncingRef.current = true;
          const m = getMarked();
          if (m) {
            Promise.resolve(m.parse(newContent)).then((parsedHtml) => {
              if (wysiwygRef.current) {
                wysiwygRef.current.innerHTML = parsedHtml;
              }
              isSyncingRef.current = false;
            });
          } else {
            isSyncingRef.current = false;
          }
        }
      } else {
        setContent(newContent);
      }

      setShowMobileTools1(false);
      e.target.value = '';
    };
    reader.readAsText(f);
  };

  const handleNewPost = async () => {
    setShowMobileTools2(false);
    if (useEditorStore.getState().content.trim() !== '') {
      const saveFirst = await confirmDialog(t('saveDraftBeforeNew'));
      if (saveFirst) saveDraft();
      else if (!(await confirmDialog(t('confirmNewPost')))) return;
    }
    const wasEditing = Boolean(editingPermlink);
    setPubTitle('');
    setContent('');
    setPubTags('');
    setCurrentDraftId(null);
    setEditingPermlink?.(null);
    setEditingOriginalTitle?.(null);
    setIsPubTitleManuallyEdited?.(false);
    setAllowTitleChangeInEdit?.(false);
    if (wasEditing) {
      notify?.(t('editModeExitedNotify'));
    }
    useHistoryStore.getState().clearHistory();
    clearVisualHtmlBackup();
    if (wysiwygRef.current) {
      wysiwygRef.current.innerHTML = '<p><br></p>';
      updateWysiwygEmptyStatus(wysiwygRef.current);
    }
  };

  return (
    <>
      {/* Tools Popover / Bar */}
      <div className="relative shrink-0 z-50 mobile-tools-container">
        <button
          id="mobile-tools-layers-btn"
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            const nextState = !showMobileTools1;
            setShowMobileTools1(nextState);
            if (nextState) {
              setShowMobileTools2(false);
              setShowMobileToolsOpen(false);
              setShowNotificationList(false);
              setShowLangMenu(false);
            }
          }}
          className={cn(
            'flex items-center justify-center bg-[var(--bg-card)]/30 rounded-xl border border-subtle-token text-muted-token hover:text-primary hover:bg-[var(--bg-card-hover)]/50 transition-all size-8 sm:size-9',
            !isHeaderCompact && 'hidden',
          )}
          title={t('tools')}
          aria-label={t('tools')}
        >
          <Layers
            className="shrink-0"
            style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }}
          />
        </button>
        <div
          className={cn(
            isHeaderCompact
              ? cn(
                  'absolute top-full right-0 mt-2 bg-[var(--modal-bg)] border border-[var(--border-color)] p-2 rounded-xl shadow-2xl min-w-max max-w-[calc(100vw-1rem)] flex-col items-center gap-1.5 z-50',
                  showMobileTools1 ? 'flex' : 'hidden',
                )
              : 'flex flex-row items-center gap-0.5 bg-[var(--bg-card)]/30 border border-subtle-token p-0.5 rounded-xl static shadow-none mt-0 z-10',
          )}
        >
          <IconButton
            icon={Layers}
            {...getModalPreloadHandlers(loadSplitPostModal)}
            onClick={() => { setActiveModal('splitPost'); setShowMobileTools1(false); }}
            title={t('splitPost')}
            className="shrink-0 size-8 sm:size-9"
          />
          <IconButton
            icon={ListIcon}
            {...getModalPreloadHandlers(loadQueueModal)}
            onClick={() => { setActiveModal('queue'); setShowMobileTools1(false); }}
            title={t('queue')}
            className="shrink-0 size-8 sm:size-9"
          />
          <IconButton
            icon={FolderOpen}
            {...getModalPreloadHandlers(loadDraftsModal)}
            onClick={() => { setActiveModal('drafts'); setShowMobileTools1(false); }}
            title={t('drafts')}
            className="shrink-0 size-8 sm:size-9"
          />
          <div className={cn('shrink-0 bg-[var(--border-subtle)]', isHeaderCompact ? 'w-full h-px my-0.5' : 'w-px h-5 mx-0.5')} />
          <label
            className="size-8 sm:size-9 bg-[rgb(var(--accent-color)/0.1)] border border-[rgb(var(--accent-color)/0.3)] text-cyan-400 hover:bg-[rgb(var(--accent-color)/0.2)] rounded-lg transition-colors cursor-pointer shrink-0 flex items-center justify-center shadow-sm"
            title={t('importMd')}
          >
            <FileDown
              className="shrink-0"
              style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }}
            />
            <input
              type="file"
              accept=".md,.txt,.markdown,text/markdown,text/plain"
              className="hidden"
              onChange={handleImportMarkdownFile}
            />
          </label>
          <IconButton
            icon={FileUp}
            onClick={() => { downloadFile(); setShowMobileTools1(false); }}
            title={t('exportMd')}
            className="shrink-0 size-8 sm:size-9 text-muted-token hover:text-cyan-400"
          />
          {isHeaderCompact && !isPwaInstalled && !isTauriEnv() && !isNeutralinoEnv() && (
            <>
              <div className="shrink-0 bg-[var(--border-subtle)] w-full h-px my-0.5" />
              <button
                type="button"
                onClick={() => {
                  setShowMobileTools1(false);
                  handleInstallPwa();
                }}
                title={t('installApp')}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[rgb(var(--accent-color)/0.12)] border border-[rgb(var(--accent-color)/0.35)] text-cyan-400 hover:bg-[rgb(var(--accent-color)/0.2)] flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase transition-colors cursor-pointer"
              >
                <Download className="shrink-0" size={14} />
                <span>{t('installApp')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Files / Draft Actions Popover / Bar */}
      <div className="relative shrink-0 z-40 mobile-tools-container">
        <button
          id="mobile-tools-files-btn"
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            const nextState = !showMobileTools2;
            setShowMobileTools2(nextState);
            if (nextState) {
              setShowMobileTools1(false);
              setShowMobileToolsOpen(false);
              setShowNotificationList(false);
              setShowLangMenu(false);
            }
          }}
          className={cn(
            'flex items-center justify-center bg-[var(--bg-card)]/30 rounded-xl border border-subtle-token text-muted-token hover:text-primary hover:bg-[var(--bg-card-hover)]/50 transition-all size-8 sm:size-9',
            !isHeaderCompact && 'hidden',
          )}
          title={t('files')}
          aria-label={t('files')}
        >
          <FilePlus
            className="shrink-0"
            style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }}
          />
        </button>
        <div
          className={cn(
            isHeaderCompact
              ? cn(
                  'absolute top-full right-0 mt-2 bg-[var(--modal-bg)] border border-[var(--border-color)] p-2 rounded-xl shadow-2xl min-w-max max-w-[calc(100vw-1rem)] flex-col items-stretch gap-1.5 z-40',
                  showMobileTools2 ? 'flex' : 'hidden',
                )
              : 'flex flex-row items-center gap-0.5 bg-[var(--bg-card)]/30 border border-subtle-token p-0.5 rounded-xl static shadow-none mt-0 z-10',
          )}
        >
          <IconButton
            icon={FilePlus}
            onClick={() => void handleNewPost()}
            title={t('newPost')}
            className="shrink-0 size-8 sm:size-9 flex mx-auto"
          />
          <div className={cn('shrink-0 bg-[var(--border-subtle)]', isHeaderCompact ? 'w-full h-px my-0.5' : 'w-px h-5 mx-0.5')} />
          <div className="flex flex-row items-center surface-sidebar border border-token rounded-lg overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => { saveDraft(); setShowMobileTools2(false); }}
              className="px-2 py-1.5 hover:surface-card text-secondary border-r border-token flex items-center justify-center gap-1 text-[10px] font-bold uppercase transition-colors cursor-pointer"
              title={t('saveDraft')}
            >
              <Save
                className="shrink-0"
                style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }}
              />
              <span className={cn(isHeaderCompact ? 'inline' : 'hidden')}>{t('saveDraft')}</span>
            </button>
            <button
              type="button"
              onClick={() => { saveDraft(); setShowMobileTools2(false); }}
              className="px-2 py-1.5 flex items-center justify-center transition-colors hover:bg-[rgb(var(--accent-color)/0.1)] text-[rgb(var(--accent-color))] hover:text-[rgb(var(--accent-color))] cursor-pointer"
              title={t('ready')}
              aria-label={t('ready')}
            >
              <CheckCircle
                className="shrink-0"
                style={{ width: 'var(--header-icon-size, 18px)', height: 'var(--header-icon-size, 18px)' }}
              />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
