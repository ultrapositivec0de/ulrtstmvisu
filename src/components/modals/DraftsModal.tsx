import React, { useState } from 'react';
import {
  Trash2,
  FileText,
  FolderOpen,
  FileDown,
  FileUp,
  Rocket,
  CheckCircle
} from 'lucide-react';
import { BaseModal } from './BaseModal';
import { cn } from '../../lib/utils';
import { Draft } from '../../types';
import { useHistoryStore } from '../../store';
import {
  clearVisualHtmlBackup,
  saveVisualHtmlBackup,
  setVisualHtmlStale,
} from '../../services/editor/editorPersistence';
import { getModalPreloadHandlers, loadPublishModal } from './modalLoaders';

export interface DraftsModalProps {
  isOpen: boolean;
  onClose: () => void;
  setContent: (content: string) => void;
  setPubTitle: (title: string) => void;
  setPubTags: (tags: string) => void;
  currentDraftId: string | null;
  setCurrentDraftId: (id: string | null) => void;
  editorMode: string;
  wysiwygRef: any;
  isSyncingRef: any;
  getMarked: any;
  exportBackup: () => void;
  importBackup: (e: React.ChangeEvent<HTMLInputElement>) => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  notify: (msg: string, type?: any) => void;
  setActiveModal: (modal: any) => void;
  t: (key: any) => string;
  
  // From useDrafts hook
  drafts: Draft[];
  deleteDraft: (id: string) => void;
  toggleDraftStatus: (id: string) => void;

  // Edit metadata
  editingPermlink?: string | null;
  setEditingPermlink?: (p: string | null) => void;
  setEditingOriginalTitle?: (t: string | null) => void;
  setIsPubTitleManuallyEdited?: (v: boolean) => void;
  setAllowTitleChangeInEdit?: (v: boolean) => void;
}

export const DraftsModal: React.FC<DraftsModalProps> = (props) => {
  const {
    isOpen,
    onClose,
    setContent,
    setPubTitle,
    setPubTags,
    setCurrentDraftId,
    editorMode,
    wysiwygRef,
    isSyncingRef,
    getMarked,
    exportBackup,
    importBackup,
    confirmDialog,
    notify,
    setActiveModal,
    t,
    drafts,
    deleteDraft,
    toggleDraftStatus,
    editingPermlink,
    setEditingPermlink,
    setEditingOriginalTitle,
    setIsPubTitleManuallyEdited,
    setAllowTitleChangeInEdit
  } = props;

  const [draftFilter, setDraftFilter] = useState<'all' | 'working' | 'ready'>('all');

  const filtered = drafts.filter((d: Draft) => draftFilter === 'all' || d.status === draftFilter);

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      icon={FolderOpen}
      title={t('drafts')}
      modalKey="modal-drafts"
      headerRight={
        <div className="flex items-center gap-1.5">
          <label 
            className="p-1.5 text-[var(--text-muted)] hover:text-cyan-400 bg-[var(--bg-card)] hover:bg-cyan-500/10 rounded-lg border border-[var(--border-color)] hover:border-cyan-500/40 transition-colors flex items-center justify-center cursor-pointer"
            title={t('importBackup')}
          >
            <FileDown size={16} />
            <input type="file" accept=".zip,.json,application/zip,application/x-zip-compressed,application/json,application/octet-stream" className="hidden" onChange={importBackup} />
          </label>
          <button 
            onClick={exportBackup}
            className="p-1.5 text-[var(--text-muted)] hover:text-cyan-400 bg-[var(--bg-card)] hover:bg-cyan-500/10 rounded-lg border border-[var(--border-color)] hover:border-cyan-500/40 transition-colors flex items-center justify-center cursor-pointer"
            title={t('exportBackup')}
          >
            <FileUp size={16} />
          </button>
        </div>
      }
      bodyClassName="flex flex-col flex-1 overflow-hidden"
    >
      {/* Filter Tabs */}
      <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-[var(--border-color)] flex gap-1.5 bg-[var(--bg-main)]/40">
        {(['all', 'working', 'ready'] as const).map(f => (
          <button
            key={f}
            onClick={() => setDraftFilter(f)}
            className={cn(
              "text-xs px-3 py-1 rounded-full border transition-all font-semibold cursor-pointer",
              draftFilter === f 
                ? "bg-[var(--accent-hex)] border-[var(--accent-hex)] text-[var(--text-on-accent)] shadow-xs" 
                : "bg-[var(--bg-card)] border-[var(--border-color)] text-[var(--text-muted)] hover:border-[var(--text-muted)] hover:text-[var(--text-main)]"
            )}
          >
            {t(f as any)}
          </button>
        ))}
      </div>

      {/* Draft List */}
      <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar space-y-2.5 flex-1 max-h-[60vh]">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-[var(--text-muted)]">
            <FileText size={44} className="mx-auto mb-3 opacity-20" />
            <p className="text-xs sm:text-sm font-medium">{t('noDrafts')}</p>
          </div>
        ) : (
          filtered.map((draft: Draft, idx: number) => (
            <div 
              key={draft.id || `draft-${draft.date || idx}`}
              className="group p-3.5 sm:p-4 bg-[var(--bg-main)]/50 hover:bg-[var(--bg-card)] border border-[var(--border-color)] hover:border-cyan-500/40 rounded-xl transition-all flex justify-between items-center gap-3"
            >
              <button
                type="button"
                className="min-w-0 flex-1 text-left cursor-pointer rounded-lg"
                onClick={async () => {
                  if (await confirmDialog(t('loadDraftConfirm'))) {
                    const hadEditMode = Boolean(editingPermlink);
                    const restoredTitle = draft.editingPermlink
                      ? (draft.editingOriginalTitle ?? draft.title)
                      : draft.title;
                    setIsPubTitleManuallyEdited?.(false);
                    setAllowTitleChangeInEdit?.(false);
                    setEditingPermlink?.(draft.editingPermlink || null);
                    setEditingOriginalTitle?.(draft.editingPermlink ? restoredTitle : null);
                    setPubTitle(restoredTitle);
                    if (draft.tags !== undefined) setPubTags(draft.tags);
                    setCurrentDraftId(draft.id);
                    useHistoryStore.getState().clearHistory();
                    setContent(draft.body);
                    clearVisualHtmlBackup();
                    
                    if (editorMode === 'visual' && wysiwygRef.current) {
                      isSyncingRef.current = true;
                      const m = getMarked();
                      if (m) {
                        const parsed = await m.parse(draft.body);
                        if (wysiwygRef.current) {
                          wysiwygRef.current.innerHTML = parsed;
                          saveVisualHtmlBackup(parsed);
                          setVisualHtmlStale(false);
                        }
                      }
                      isSyncingRef.current = false;
                    }

                    if (draft.editingPermlink) {
                      notify(t('draftEditModeLoadedNotify'), 'info');
                    } else if (hadEditMode) {
                      notify(t('editModeExitedNotify'), 'info');
                    }
                    
                    onClose();
                  }
                }}
              >
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-xs sm:text-sm text-[var(--text-main)] truncate">{draft.title || t('untitled')}</h4>
                  {draft.editingPermlink && (
                    <span className="text-[9px] bg-amber-500/15 text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/30 uppercase font-bold tracking-tight shrink-0">
                      {t('draftEditBadge')}
                    </span>
                  )}
                  {draft.status === 'ready' && (
                    <span className="text-[9px] bg-green-500/15 text-green-400 px-1.5 py-0.5 rounded border border-green-500/30 uppercase font-bold tracking-tight shrink-0">
                      {t('ready')}
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[var(--text-muted)] mt-1">{draft.date}</p>
              </button>

              <div className="flex gap-1 items-center shrink-0">
                <button
                  type="button"
                  {...getModalPreloadHandlers(loadPublishModal)}
                  onClick={(e) => {
                    e.stopPropagation();
                    const hadEditMode = Boolean(editingPermlink);
                    const restoredTitle = draft.editingPermlink
                      ? (draft.editingOriginalTitle ?? draft.title)
                      : draft.title;
                    setIsPubTitleManuallyEdited?.(false);
                    setAllowTitleChangeInEdit?.(false);
                    setEditingPermlink?.(draft.editingPermlink || null);
                    setEditingOriginalTitle?.(draft.editingPermlink ? restoredTitle : null);
                    setPubTitle(restoredTitle);
                    if (draft.tags !== undefined) setPubTags(draft.tags);
                    setCurrentDraftId(draft.id);
                    useHistoryStore.getState().clearHistory();
                    setContent(draft.body);
                    if (draft.editingPermlink) {
                      notify(t('draftEditModeLoadedNotify'), 'info');
                    } else if (hadEditMode) {
                      notify(t('editModeExitedNotify'), 'info');
                    }
                    setActiveModal('publish');
                  }}
                  title={t('publish')}
                  className="p-1.5 sm:p-2 text-cyan-400 hover:bg-cyan-500/10 rounded-lg opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <Rocket size={18} />
                </button>
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleDraftStatus(draft.id);
                    notify(t('success'), 'success');
                  }}
                  title={draft.status === 'ready' ? t('working') : t('ready')}
                  className={cn(
                    "p-1.5 sm:p-2 rounded-lg opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer",
                    draft.status === 'ready' ? "text-green-400 hover:bg-green-400/10" : "text-[var(--text-muted)] hover:bg-[var(--border-color)]"
                  )}
                >
                  <CheckCircle size={18} />
                </button>
                <button 
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (await confirmDialog(t('delete') + '?')) {
                      deleteDraft(draft.id);
                      notify(t('success'), 'success');
                    }
                  }}
                  className="p-1.5 sm:p-2 text-[var(--text-muted)] hover:text-red-400 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  title={t('delete')}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </BaseModal>
  );
};
