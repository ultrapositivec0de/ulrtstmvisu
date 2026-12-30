import {
  emitImageCacheUpdated,
  getAllCachedImages,
  upsertCachedImage,
} from '../imageCacheDb';
import { getCurrentAppVersion } from '../updateCheckService';
import { saveFileNatively } from '../../utils/fileSaver';
import { loadInitialReaderConfig, useReaderStore } from '../../store/readerStore';
import { useThemeStore } from '../../store/themeStore';
import { useOnboardingStore } from '../../store/onboardingStore';
import {
  ALL_BACKUP_CATEGORIES,
  ALLOWED_LOCALSTORAGE_KEYS,
  type BackupCategory,
  type BatchBackupBundle,
  type ExportedCachedImageLink,
  formatCachedLinksAsMarkdown,
  formatCachedLinksAsTxt,
  parseBatchBackupPayload,
  type ParsedBackupPreview,
  SETTINGS_CATEGORY_KEYS,
} from './batchSettingsBackupParser';

export {
  ALL_BACKUP_CATEGORIES,
  type BackupCategory,
  type BatchBackupBundle,
  type ExportedCachedImageLink,
  formatCachedLinksAsMarkdown,
  formatCachedLinksAsTxt,
  parseBatchBackupPayload,
  type ParsedBackupPreview,
};

export interface BatchImportResult {
  importedSettingsKeys: number;
  importedGalleryLinks: number;
  skippedInvalidLinks: number;
  restoredCategories: BackupCategory[];
}

function readLocalStorageKeys(keys: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof localStorage === 'undefined') return out;
  for (const key of keys) {
    try {
      const val = localStorage.getItem(key);
      if (val !== null) {
        out[key] = val;
      }
    } catch {
      // ignore storage read error
    }
  }
  return out;
}

export async function collectBatchBackupBundle(
  selectedCategories: BackupCategory[]
): Promise<BatchBackupBundle> {
  const uniqueCats = Array.from(new Set(selectedCategories));
  const settings: BatchBackupBundle['settings'] = {};

  for (const cat of uniqueCats) {
    if (cat === 'cachedGalleryLinks') continue;
    settings[cat] = readLocalStorageKeys(SETTINGS_CATEGORY_KEYS[cat]);
  }

  let cachedGalleryLinks: ExportedCachedImageLink[] = [];
  if (uniqueCats.includes('cachedGalleryLinks')) {
    const records = await getAllCachedImages();
    cachedGalleryLinks = records.map((r) => ({
      canonicalUrl: r.canonicalUrl,
      originalName: r.originalName || '',
      serverHashName: r.serverHashName || '',
      mimeType: r.mimeType || 'image/jpeg',
      source: r.source,
      keepLink: Boolean(r.keepLink),
      exif: r.exif,
      createdAt: Number(r.createdAt || Date.now()),
      lastUsedAt: Number(r.lastUsedAt || Date.now()),
    }));
  }

  return {
    schema: 'ultra-steem-backup-v1',
    exportedAt: new Date().toISOString(),
    appVersion: getCurrentAppVersion(),
    categories: uniqueCats,
    settings,
    cachedGalleryLinks,
  };
}

function getDateFileStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function exportBatchSettingsBundle(
  selectedCategories: BackupCategory[],
  format: 'zip' | 'json'
): Promise<{ ok: boolean; bundle: BatchBackupBundle }> {
  const bundle = await collectBatchBackupBundle(selectedCategories);
  const stamp = getDateFileStamp();

  if (format === 'json') {
    const jsonText = JSON.stringify(bundle, null, 2);
    const blob = new Blob([jsonText], { type: 'application/json' });
    const ok = await saveFileNatively(blob, `ultra-steem-backup-${stamp}.json`, 'application/json');
    return { ok, bundle };
  }

  const { strToU8, zipSync } = await import('fflate');

  const files: Record<string, Uint8Array> = {
    'manifest.json': strToU8(
      JSON.stringify(
        {
          schema: bundle.schema,
          exportedAt: bundle.exportedAt,
          appVersion: bundle.appVersion,
          categories: bundle.categories,
        },
        null,
        2
      )
    ),
    'settings-bundle.json': strToU8(JSON.stringify(bundle, null, 2)),
  };

  if (bundle.categories.includes('cachedGalleryLinks')) {
    files['cached-gallery-links.json'] = strToU8(JSON.stringify(bundle.cachedGalleryLinks, null, 2));
    files['cached-gallery-links.md'] = strToU8(formatCachedLinksAsMarkdown(bundle.cachedGalleryLinks));
  }

  const zipped = zipSync(files, { level: 6 });
  const copyBuffer = new Uint8Array(zipped).buffer;
  const blob = new Blob([copyBuffer], { type: 'application/zip' });
  const ok = await saveFileNatively(blob, `ultra-steem-backup-${stamp}.zip`, 'application/zip');
  return { ok, bundle };
}

export async function exportCachedGalleryLinksOnly(
  format: 'json' | 'txt' | 'md'
): Promise<{ ok: boolean; count: number }> {
  const bundle = await collectBatchBackupBundle(['cachedGalleryLinks']);
  const links = bundle.cachedGalleryLinks;
  const stamp = getDateFileStamp();

  if (format === 'json') {
    const blob = new Blob([JSON.stringify(links, null, 2)], { type: 'application/json' });
    const ok = await saveFileNatively(blob, `steem-gallery-links-${stamp}.json`, 'application/json');
    return { ok, count: links.length };
  }
  if (format === 'md') {
    const blob = new Blob([formatCachedLinksAsMarkdown(links)], { type: 'text/markdown' });
    const ok = await saveFileNatively(blob, `steem-gallery-links-${stamp}.md`, 'text/markdown');
    return { ok, count: links.length };
  }
  const blob = new Blob([formatCachedLinksAsTxt(links)], { type: 'text/plain' });
  const ok = await saveFileNatively(blob, `steem-gallery-links-${stamp}.txt`, 'text/plain');
  return { ok, count: links.length };
}

export async function applyBatchBackupImport(
  bundle: BatchBackupBundle,
  categoriesToRestore: BackupCategory[]
): Promise<BatchImportResult> {
  let importedSettingsKeys = 0;
  let importedGalleryLinks = 0;
  let skippedInvalidLinks = 0;
  const restoredCategories: BackupCategory[] = [];

  for (const cat of categoriesToRestore) {
    if (cat === 'cachedGalleryLinks') continue;
    const rawMap = bundle.settings[cat];
    if (!rawMap || typeof rawMap !== 'object') continue;

    let catApplied = 0;
    for (const [k, v] of Object.entries(rawMap)) {
      if (!ALLOWED_LOCALSTORAGE_KEYS.has(k) || typeof v !== 'string') continue;
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(k, v);
          importedSettingsKeys++;
          catApplied++;
        } catch {
          // ignore storage write failure
        }
      }
    }
    if (catApplied > 0) {
      restoredCategories.push(cat);
    }
  }

  if (typeof localStorage !== 'undefined') {
    if (restoredCategories.includes('readerFiltersAndLists')) {
      try {
        useReaderStore.setState({ config: loadInitialReaderConfig() });
      } catch {
        // ignore live-sync error
      }
    }
    if (restoredCategories.includes('appearance')) {
      try {
        const themeId = localStorage.getItem('steem_theme_id') as any;
        if (themeId) {
          useThemeStore.getState().setThemeId(themeId);
        }
      } catch {
        // ignore live-sync error
      }
    }
    if (restoredCategories.includes('editorAndAudio')) {
      try {
        const rawOnboarding = localStorage.getItem('steem_onboarding_state_v1');
        if (rawOnboarding) {
          const parsed = JSON.parse(rawOnboarding);
          if (typeof parsed?.showSteemSyntaxHints === 'boolean') {
            useOnboardingStore.getState().setShowSteemSyntaxHints(parsed.showSteemSyntaxHints);
          }
        }
      } catch {
        // ignore live-sync error
      }
    }
  }

  if (categoriesToRestore.includes('cachedGalleryLinks') && bundle.cachedGalleryLinks.length > 0) {
    for (const link of bundle.cachedGalleryLinks) {
      const record = await upsertCachedImage({
        url: link.canonicalUrl,
        originalName: link.originalName,
        source: link.source,
        keepLink: true,
        exif: link.exif,
        silent: true,
      });
      if (record) {
        importedGalleryLinks++;
      } else {
        skippedInvalidLinks++;
      }
    }
    if (importedGalleryLinks > 0) {
      emitImageCacheUpdated();
      restoredCategories.push('cachedGalleryLinks');
    }
  }

  return {
    importedSettingsKeys,
    importedGalleryLinks,
    skippedInvalidLinks,
    restoredCategories,
  };
}
