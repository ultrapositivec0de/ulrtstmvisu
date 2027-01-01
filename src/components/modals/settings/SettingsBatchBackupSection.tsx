import React, { useState, useRef } from 'react';
import { Archive, Check, Download, FileJson, FileText, Image as ImageIcon, Upload } from 'lucide-react';
import {
  ALL_BACKUP_CATEGORIES,
  applyBatchBackupImport,
  type BackupCategory,
  exportBatchSettingsBundle,
  exportCachedGalleryLinksOnly,
  parseBatchBackupPayload,
  type ParsedBackupPreview,
} from '../../../services/backup/batchSettingsBackupService';
import { cn } from '../../../lib/utils';
import type { TranslationKey } from '../../../locales';

export interface SettingsBatchBackupSectionProps {
  notify: (msg: string, type?: any) => void;
  t: (key: any) => string;
}

const CATEGORY_LABEL_KEY: Record<BackupCategory, TranslationKey> = {
  appearance: 'backupCatAppearance',
  editorAndAudio: 'backupCatEditorAudio',
  readerFiltersAndLists: 'backupCatReaderFilters',
  cachedGalleryLinks: 'backupCatGalleryLinks',
};

export const SettingsBatchBackupSection: React.FC<SettingsBatchBackupSectionProps> = ({
  notify,
  t,
}) => {
  const [selectedCats, setSelectedCats] = useState<BackupCategory[]>([...ALL_BACKUP_CATEGORIES]);
  const [isBusy, setIsBusy] = useState(false);
  const [importPreview, setImportPreview] = useState<ParsedBackupPreview | null>(null);
  const [restoreCats, setRestoreCats] = useState<BackupCategory[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const toggleCategory = (cat: BackupCategory, list: BackupCategory[], setter: (v: BackupCategory[]) => void) => {
    if (list.includes(cat)) {
      setter(list.filter((c) => c !== cat));
    } else {
      setter([...list, cat]);
    }
  };

  const handleExportBundle = async (format: 'zip' | 'json') => {
    if (selectedCats.length === 0) {
      notify(t('backupSelectAtLeastOne'), 'warning');
      return;
    }
    setIsBusy(true);
    try {
      const { ok } = await exportBatchSettingsBundle(selectedCats, format);
      if (ok) {
        notify(t('batchBackupExportSuccess'), 'success');
      }
    } catch (err: any) {
      notify(`${t('backupErrorPrefix')}: ${err?.message || 'Export error'}`, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleExportLinks = async (format: 'json' | 'txt' | 'md') => {
    setIsBusy(true);
    try {
      const { ok, count } = await exportCachedGalleryLinksOnly(format);
      if (ok) {
        notify(t('backupGalleryLinksExported').replace('{count}', String(count)), 'success');
      }
    } catch (err: any) {
      notify(`${t('backupErrorPrefix')}: ${err?.message || 'Export error'}`, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSelectImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsBusy(true);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parseBatchBackupPayload(file.name, new Uint8Array(buffer));
      if (parsed.totalSettingsKeys === 0 && parsed.totalGalleryLinks === 0) {
        notify(t('backupEmptyImportFile'), 'warning');
        setImportPreview(null);
        return;
      }
      setImportPreview(parsed);
      setRestoreCats([...parsed.bundle.categories]);
    } catch (err: any) {
      notify(`${t('backupErrorPrefix')}: ${err?.message || 'Invalid file'}`, 'error');
      setImportPreview(null);
    } finally {
      setIsBusy(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview || restoreCats.length === 0) {
      notify(t('backupSelectAtLeastOne'), 'warning');
      return;
    }
    setIsBusy(true);
    try {
      const res = await applyBatchBackupImport(importPreview.bundle, restoreCats);
      notify(
        t('backupImportApplied')
          .replace('{keys}', String(res.importedSettingsKeys))
          .replace('{links}', String(res.importedGalleryLinks)),
        'success'
      );
      setImportPreview(null);
    } catch (err: any) {
      notify(`${t('backupErrorPrefix')}: ${err?.message || 'Import error'}`, 'error');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-2xl space-y-4">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-cyan-500/10 text-cyan-400 rounded-lg shrink-0">
          <Archive size={18} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-[var(--text-main)]">{t('backupSectionTitle')}</p>
          <p className="text-[11px] text-[var(--text-muted)] leading-snug">{t('backupSectionDesc')}</p>
        </div>
      </div>

      {/* Category selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {ALL_BACKUP_CATEGORIES.map((cat) => {
          const active = selectedCats.includes(cat);
          return (
            <button
              key={cat}
              type="button"
              onClick={() => toggleCategory(cat, selectedCats, setSelectedCats)}
              className={cn(
                'flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer',
                active
                  ? 'border-cyan-500/50 bg-cyan-500/10 text-[var(--text-main)]'
                  : 'border-[var(--border-color)] bg-[var(--bg-card)]/60 text-[var(--text-muted)]'
              )}
            >
              <span
                className={cn(
                  'w-4 h-4 rounded flex items-center justify-center border shrink-0',
                  active
                    ? 'bg-cyan-600 border-cyan-500 text-on-accent'
                    : 'border-[var(--border-color)] bg-[var(--bg-main)]'
                )}
              >
                {active && <Check size={11} />}
              </span>
              <span className="text-xs font-medium leading-tight">{t(CATEGORY_LABEL_KEY[cat])}</span>
            </button>
          );
        })}
      </div>

      {/* Export / Import Bundle Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => handleExportBundle('zip')}
          className="px-3 py-2 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-on-accent transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          <Download size={14} />
          {t('backupExportZipBtn')}
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => handleExportBundle('json')}
          className="px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-color)] bg-[var(--bg-card)] hover:border-cyan-500/50 text-[var(--text-main)] transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          <FileJson size={14} className="text-cyan-400" />
          {t('backupExportJsonBtn')}
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={() => fileInputRef.current?.click()}
          className="px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border-color)] bg-[var(--bg-card)] hover:border-cyan-500/50 text-[var(--text-main)] transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer sm:ml-auto"
        >
          <Upload size={14} className="text-cyan-400" />
          {t('backupImportBtn')}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".zip,.json,.txt,.md,application/zip,application/json,text/plain,text/markdown"
          className="hidden"
          onChange={handleSelectImportFile}
        />
      </div>

      {/* Standalone Cached Gallery Links Export */}
      <div className="p-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)]/60 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ImageIcon size={15} className="text-cyan-400 shrink-0" />
          <span className="text-xs font-semibold text-[var(--text-main)]">
            {t('backupGalleryStandaloneLabel')}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {(['json', 'txt', 'md'] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              disabled={isBusy}
              onClick={() => handleExportLinks(fmt)}
              className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase border border-[var(--border-color)] bg-[var(--bg-main)] hover:border-cyan-500/50 text-[var(--text-main)] transition-colors flex items-center gap-1 cursor-pointer"
            >
              <FileText size={11} className="text-cyan-400" />
              .{fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Import Preview Confirmation Box */}
      {importPreview && (
        <div className="p-3.5 rounded-xl border border-cyan-500/40 bg-[var(--bg-card)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-[var(--text-main)]">
              {t('backupImportPreviewTitle')} ({importPreview.sourceFormat.toUpperCase()})
            </p>
            <button
              type="button"
              onClick={() => setImportPreview(null)}
              className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
            >
              {t('cancel')}
            </button>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {t('backupImportSummaryText')
              .replace('{keys}', String(importPreview.totalSettingsKeys))
              .replace('{links}', String(importPreview.totalGalleryLinks))}
          </p>

          <div className="flex flex-wrap gap-1.5">
            {importPreview.bundle.categories.map((cat) => {
              const checked = restoreCats.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat, restoreCats, setRestoreCats)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-medium border flex items-center gap-1.5 cursor-pointer',
                    checked
                      ? 'border-cyan-500 bg-cyan-500/15 text-cyan-400'
                      : 'border-[var(--border-color)] bg-[var(--bg-main)] text-[var(--text-muted)]'
                  )}
                >
                  {checked && <Check size={11} />}
                  {t(CATEGORY_LABEL_KEY[cat])}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isBusy || restoreCats.length === 0}
            onClick={handleConfirmImport}
            className="w-full py-2 px-3 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-on-accent transition-colors disabled:opacity-50 cursor-pointer"
          >
            {t('backupApplyRestoreBtn')}
          </button>
        </div>
      )}
    </div>
  );
};
