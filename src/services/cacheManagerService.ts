import { clearReaderTagCache, getAllTagBuckets } from './readerCacheDb';
import { getAllProfileCacheEntries } from './profileCacheDb';
import { clearImageCache, getImageCacheStats } from './imageCacheDb';
import { useReaderStore, STORAGE_KEY_PINNED_POSTS } from '../store/readerStore';
import {
  useReaderProfileStore,
  STORAGE_KEY_PROFILE_TARGET,
  STORAGE_KEY_PROFILE_ACTIVE_TAB,
  STORAGE_KEY_PROFILE_FOLLOW_SUBTAB,
} from '../store/readerProfileStore';
import {
  getNeutralinoBackupStats,
  isNeutralino,
  isTauri,
  syncNeutralinoBackupNow,
} from './nativeService';

export function formatBytesCompact(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const TEMP_SERVICE_STORAGE_KEYS = [
  'steem_visual_html_is_stale',
  'steem_editor_save_temp_visual_html',
  'steem_cached_gallery_sort',
  'steem_vote_logs',
] as const;

export interface CacheClearSelection {
  feedCache: boolean;
  profileCache: boolean;
  curationAndInbox: boolean;
  tempServiceData: boolean;
  pinnedPosts: boolean;
  imageBlobs: boolean;
  stockAndSw: boolean;
  galleryReservedImages: boolean;
  alsoRemoveGalleryLinks: boolean;
  nativeAndLinux: boolean;
}

export const DEFAULT_CACHE_CLEAR_SELECTION: CacheClearSelection = {
  feedCache: true,
  profileCache: true,
  curationAndInbox: true,
  tempServiceData: true,
  pinnedPosts: false,
  imageBlobs: false,
  stockAndSw: true,
  galleryReservedImages: false,
  alsoRemoveGalleryLinks: false,
  nativeAndLinux: false,
};

export interface CachePathSize {
  path: string;
  sizeBytes: number;
  fileCount: number;
}

export interface LinuxCacheDirEntry {
  id: string;
  label: string;
  baseDir: string;
  cachePaths: string[];
  cachePathSizes?: CachePathSize[];
  sizeBytes: number;
  fileCount: number;
  isCurrentApp: boolean;
  isProtectedInfo: boolean;
  isDuplicateOrOrphan?: boolean;
}

export interface ClearNativeResult {
  removedPaths: string[];
  freedBytes: number;
  errors: string[];
  lockedPaths?: string[];
}

export interface CacheCategoryStat {
  bytes: number;
  count: number;
}

export interface CacheBreakdown {
  feedCache: CacheCategoryStat;
  profileCache: CacheCategoryStat;
  curationAndInbox: CacheCategoryStat;
  tempServiceData: CacheCategoryStat;
  pinnedPosts: CacheCategoryStat;
  imageBlobs: CacheCategoryStat & {
    blobCount: number;
  };
  galleryReservedImages: CacheCategoryStat & {
    blobCount: number;
    uploadedLinksCount: number;
  };
  stockAndSw: CacheCategoryStat & {
    stockBlobCount: number;
    stockBlobBytes: number;
  };
  nativeAndLinux: CacheCategoryStat & {
    platform: 'tauri' | 'neutralino' | 'web';
    dirs: LinuxCacheDirEntry[];
  };
  scannedAt: number;
}

export interface CacheClearSummary {
  clearedCategories: string[];
  freedBytes: number;
  errors: string[];
  partialBlobCleanup?: boolean;
  lockedPaths?: string[];
}

const KNOWN_LINUX_APP_IDS = [
  'org.ultraeditor.neutralino',
  'com.ultraeditor.desktop',
  'org.ultrapositive.steemeditorpro',
  'ultraeditor',
  'ultra-steem-editor',
  'Ultra Steem Editor',
  'js.neutralino.sample',
  'dev-neu',
  'neutralino-linux_x64',
  'neutralino-linux_arm64',
  'webkitgtk',
];

const SAFE_NEUTRALINO_CACHE_DIR_NAMES = new Set([
  'webkitcache',
  'networkcache',
  'mediacache',
  'cache',
  'code cache',
  'gpucache',
  'dawncache',
  'fscacheddata',
  'scriptcache',
  'shader_cache',
  'shadercache',
  'grshadercache',
  'cachestorage',
  'applicationcache',
  'offlinewebapplicationcache',
  'blob_storage',
  'resourceloadstatistics',
  'blobs',
]);

const PROTECTED_NEUTRALINO_DIR_NAMES = new Set([
  'indexeddb',
  'localstorage',
  'local storage',
  'databases',
  'cookies',
  'sessionstorage',
  'storage',
  'keyval-store',
  'preferences',
]);

const CONTAINER_NEUTRALINO_DIR_NAMES = new Set([
  'ebwebview',
  'default',
  'webkit',
  'webkitgtk',
  'webkitwebsitedata',
  'profiles',
  'profile',
  'service worker',
]);

const IMAGE_HTTP_CACHE_DIR_NAMES = new Set([
  'webkitcache',
  'networkcache',
  'mediacache',
  'blob_storage',
  'blobs',
  'cache',
]);

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), ms);
  });
  return Promise.race([
    promise
      .then((res) => {
        if (timer !== undefined) clearTimeout(timer);
        return res;
      })
      .catch(() => {
        if (timer !== undefined) clearTimeout(timer);
        return fallback;
      }),
    timeoutPromise,
  ]);
}

function getNeutralinoRuntimeAppIds(): string[] {
  const ids = new Set<string>(KNOWN_LINUX_APP_IDS);
  if (typeof window !== 'undefined') {
    const win = window as any;
    const nlAppId = typeof win.NL_APPID === 'string' ? win.NL_APPID.trim() : '';
    if (nlAppId) ids.add(nlAppId);

    const nlArg0 = Array.isArray(win.NL_ARGS) && typeof win.NL_ARGS[0] === 'string' ? win.NL_ARGS[0] : '';
    if (nlArg0) {
      const base = nlArg0.split(/[/\\]/).filter(Boolean).pop() || '';
      if (base) ids.add(base);
    }
  }
  return Array.from(ids);
}

function utf8ByteLength(raw: string | null | undefined): number {
  if (!raw) return 0;
  try {
    return new Blob([raw]).size;
  } catch {
    return raw.length * 2;
  }
}

async function estimateItemsByteLengthYielding(
  items: unknown[],
  chunkSize = 4
): Promise<number> {
  if (!Array.isArray(items) || items.length === 0) return 0;
  let totalBytes = 2; // '[' and ']'
  for (let i = 0; i < items.length; i += 1) {
    try {
      const serialized = JSON.stringify(items[i]);
      totalBytes += utf8ByteLength(serialized) + (i > 0 ? 1 : 0);
    } catch {
      // Skip unserializable entry
    }
    if ((i + 1) % chunkSize === 0 && i + 1 < items.length) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }
  return totalBytes;
}

function safeJsonCount(raw: string | null | undefined): number {
  if (!raw) return 0;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.length;
    if (parsed && typeof parsed === 'object') return Object.keys(parsed).length;
    return 0;
  } catch {
    return 0;
  }
}

async function scanNeutralinoDirStats(
  fsApi: any,
  dirPath: string,
  depth = 0,
  budget = { statsCalls: 0, maxStatsCalls: 300, deadline: Date.now() + 3000 }
): Promise<{ sizeBytes: number; fileCount: number }> {
  if (depth > 4 || Date.now() > budget.deadline) {
    return { sizeBytes: 0, fileCount: 0 };
  }
  try {
    const entries = await withTimeout<any>(fsApi.readDirectory(dirPath), 1500, null);
    if (!Array.isArray(entries)) return { sizeBytes: 0, fileCount: 0 };

    let sizeBytes = 0;
    let fileCount = 0;
    const filePaths: string[] = [];
    const subDirs: string[] = [];

    for (const entry of entries) {
      const name = entry?.entry;
      if (!name || name === '.' || name === '..') continue;
      const fullPath = `${dirPath.replace(/\/+$/, '')}/${name}`;
      if (entry.type === 'FILE') {
        fileCount += 1;
        filePaths.push(fullPath);
      } else if (entry.type === 'DIRECTORY') {
        subDirs.push(fullPath);
      }
    }

    // Batch getStats with bounded concurrency & call cap so large WebKitCache dirs never stall Neutralino IPC
    const remainingBudget = Math.max(0, budget.maxStatsCalls - budget.statsCalls);
    const toStat = filePaths.slice(0, remainingBudget);
    budget.statsCalls += toStat.length;

    const BATCH_SIZE = 12;
    for (let i = 0; i < toStat.length; i += BATCH_SIZE) {
      if (Date.now() > budget.deadline) break;
      const chunk = toStat.slice(i, i + BATCH_SIZE);
      const statsList = await Promise.all(
        chunk.map((fp) => withTimeout<any>(fsApi.getStats(fp), 800, null))
      );
      for (const st of statsList) {
        if (st?.size) {
          sizeBytes += Number(st.size);
        }
      }
    }

    for (const subPath of subDirs) {
      if (Date.now() > budget.deadline) break;
      const sub = await scanNeutralinoDirStats(fsApi, subPath, depth + 1, budget);
      sizeBytes += sub.sizeBytes;
      fileCount += sub.fileCount;
    }

    return { sizeBytes, fileCount };
  } catch {
    return { sizeBytes: 0, fileCount: 0 };
  }
}

async function collectNeutralinoSafeCacheSubdirs(
  fsApi: any,
  dirPath: string,
  depth: number,
  isCacheRoot: boolean,
  out: string[],
  deadline: number
): Promise<void> {
  if (depth > 5 || Date.now() > deadline) return;
  try {
    const entries = await withTimeout<any>(fsApi.readDirectory(dirPath), 1500, null);
    if (!Array.isArray(entries)) return;

    for (const entry of entries) {
      if (Date.now() > deadline) break;
      const name = entry?.entry;
      if (!name || name === '.' || name === '..' || entry.type !== 'DIRECTORY') continue;
      const lower = String(name).toLowerCase();
      if (PROTECTED_NEUTRALINO_DIR_NAMES.has(lower)) continue;

      const full = `${dirPath.replace(/[\\/]+$/, '')}/${name}`;
      if (
        SAFE_NEUTRALINO_CACHE_DIR_NAMES.has(lower) ||
        (isCacheRoot && (lower === 'webkit' || lower === 'webkitgtk' || lower === 'webkitwebsitedata'))
      ) {
        out.push(full);
        continue;
      }

      if (depth < 4 && CONTAINER_NEUTRALINO_DIR_NAMES.has(lower)) {
        await collectNeutralinoSafeCacheSubdirs(fsApi, full, depth + 1, isCacheRoot, out, deadline);
      }
    }
  } catch {
    // Directory does not exist or inaccessible
  }
}

async function scanNeutralinoLinuxDirs(): Promise<LinuxCacheDirEntry[]> {
  if (!isNeutralino()) return [];
  const { Neutralino } = window as any;
  if (!Neutralino?.os || !Neutralino?.filesystem) return [];

  const results: LinuxCacheDirEntry[] = [];
  const homeDir = await withTimeout<string>(Neutralino.os.getPath('home'), 1500, '');
  const xdgCache = await withTimeout<string>(Neutralino.os.getEnv('XDG_CACHE_HOME'), 1500, '');
  const xdgData = await withTimeout<string>(Neutralino.os.getEnv('XDG_DATA_HOME'), 1500, '');

  const cacheRoot = (xdgCache || (homeDir ? `${homeDir}/.cache` : '')).replace(/\/+$/, '');
  const dataRoot = (xdgData || (homeDir ? `${homeDir}/.local/share` : '')).replace(/\/+$/, '');
  const seenBases = new Set<string>();
  const runtimeAppId =
    typeof (window as any).NL_APPID === 'string' && (window as any).NL_APPID.trim()
      ? (window as any).NL_APPID.trim()
      : 'org.ultraeditor.neutralino';

  const checkBase = async (id: string, label: string, base: string, isCacheRoot: boolean) => {
    const cleanBase = base.replace(/\/+$/, '');
    if (!cleanBase || seenBases.has(cleanBase)) return;
    seenBases.add(cleanBase);

    const cachePaths: string[] = [];
    await collectNeutralinoSafeCacheSubdirs(
      Neutralino.filesystem,
      cleanBase,
      0,
      isCacheRoot,
      cachePaths,
      Date.now() + 4000
    );

    if (cachePaths.length === 0) return;

    let totalBytes = 0;
    let totalFiles = 0;
    const cachePathSizes: CachePathSize[] = [];
    const budget = { statsCalls: 0, maxStatsCalls: 300, deadline: Date.now() + 3500 };

    for (const full of cachePaths) {
      if (Date.now() > budget.deadline) break;
      const stats = await scanNeutralinoDirStats(Neutralino.filesystem, full, 0, budget);
      totalBytes += stats.sizeBytes;
      totalFiles += stats.fileCount;
      cachePathSizes.push({
        path: full,
        sizeBytes: stats.sizeBytes,
        fileCount: stats.fileCount,
      });
    }

    const isCurrentApp = id === 'org.ultraeditor.neutralino' || id === runtimeAppId;
    results.push({
      id,
      label,
      baseDir: cleanBase,
      cachePaths,
      cachePathSizes,
      sizeBytes: totalBytes,
      fileCount: totalFiles,
      isCurrentApp,
      isProtectedInfo: false,
      isDuplicateOrOrphan: !isCurrentApp,
    });
  };

  const appIds = getNeutralinoRuntimeAppIds();
  for (const id of appIds) {
    if (cacheRoot) {
      await checkBase(id, `~/.cache/${id}`, `${cacheRoot}/${id}`, true);
    }
    if (dataRoot) {
      await checkBase(id, `~/.local/share/${id}`, `${dataRoot}/${id}`, false);
    }
  }

  const backupStats = await getNeutralinoBackupStats();
  if (backupStats) {
    results.push({
      id: 'neutralino-backup',
      label: '~/.steem_writer_backup.json (Backup)',
      baseDir: backupStats.path,
      cachePaths: [],
      sizeBytes: backupStats.sizeBytes,
      fileCount: 1,
      isCurrentApp: false,
      isProtectedInfo: true,
    });
  }

  return results;
}

async function removeNeutralinoPathBestEffort(
  fsApi: any,
  target: string,
  depth = 0
): Promise<{ removedAny: boolean; errors: string[] }> {
  const directOk = await withTimeout(
    fsApi.remove(target).then(() => true),
    6000,
    false
  );
  if (directOk) {
    return { removedAny: true, errors: [] };
  }

  if (depth >= 4) {
    return { removedAny: false, errors: [`${target}: remove failed or timed out`] };
  }

  // Fallback for locked WebKitCache directories: delete unlocked children recursively
  const entries = await withTimeout<any>(fsApi.readDirectory(target), 1500, null);
  if (!Array.isArray(entries)) {
    return { removedAny: false, errors: [] };
  }

  let removedAny = false;
  const errors: string[] = [];
  for (const entry of entries) {
    const name = entry?.entry;
    if (!name || name === '.' || name === '..') continue;
    const childPath = `${target.replace(/\/+$/, '')}/${name}`;
    if (entry.type === 'DIRECTORY') {
      const subRes = await removeNeutralinoPathBestEffort(fsApi, childPath, depth + 1);
      if (subRes.removedAny) removedAny = true;
      errors.push(...subRes.errors);
    } else {
      const fileOk = await withTimeout(
        fsApi.remove(childPath).then(() => true),
        2000,
        false
      );
      if (fileOk) removedAny = true;
    }
  }

  await withTimeout(fsApi.remove(target).then(() => true), 2000, false);
  return { removedAny, errors };
}

export async function scanNativeCacheDirectories(): Promise<{
  platform: 'tauri' | 'neutralino' | 'web';
  dirs: LinuxCacheDirEntry[];
}> {
  if (isTauri()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const dirs = await withTimeout<LinuxCacheDirEntry[]>(
        invoke<LinuxCacheDirEntry[]>('scan_linux_cache_dirs'),
        5000,
        []
      );
      return { platform: 'tauri', dirs: Array.isArray(dirs) ? dirs : [] };
    } catch (err) {
      console.debug('Tauri scan_linux_cache_dirs unavailable:', err);
      return { platform: 'tauri', dirs: [] };
    }
  }

  if (isNeutralino()) {
    const dirs = await withTimeout(scanNeutralinoLinuxDirs(), 7000, []);
    return { platform: 'neutralino', dirs };
  }

  return { platform: 'web', dirs: [] };
}

export function buildNeutralinoAllowedPathSizes(dirs: LinuxCacheDirEntry[]): Map<string, number> {
  const allowed = new Map<string, number>();
  dirs.forEach((d) => {
    if (d.isProtectedInfo) return;
    if (Array.isArray(d.cachePathSizes) && d.cachePathSizes.length > 0) {
      d.cachePathSizes.forEach((sub) => {
        allowed.set(sub.path, Math.max(0, sub.sizeBytes || 0));
      });
      d.cachePaths.forEach((p) => {
        if (!allowed.has(p)) {
          allowed.set(p, 0);
        }
      });
      return;
    }
    const perPathFallback =
      d.cachePaths.length > 0 ? Math.round(d.sizeBytes / d.cachePaths.length) : 0;
    d.cachePaths.forEach((p) => {
      allowed.set(p, perPathFallback);
    });
  });
  return allowed;
}

export function computeSafeImageHttpCacheTargets(dirs: LinuxCacheDirEntry[]): string[] {
  return dirs
    .filter((d) => !d.isProtectedInfo)
    .flatMap((d) => d.cachePaths)
    .filter((p) => {
      const seg = p.split(/[\\/]/).filter(Boolean).pop()?.toLowerCase() || '';
      return IMAGE_HTTP_CACHE_DIR_NAMES.has(seg);
    });
}

export async function clearNativeLinuxDirectories(targetPaths?: string[]): Promise<ClearNativeResult> {
  if (isTauri()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      if (targetPaths && targetPaths.length > 0) {
        return await withTimeout<ClearNativeResult>(
          invoke<ClearNativeResult>('clear_linux_cache_targets', { paths: targetPaths }),
          8000,
          { removedPaths: [], freedBytes: 0, errors: ['Tauri cache cleanup timed out'], lockedPaths: [] }
        );
      }
      return await withTimeout<ClearNativeResult>(
        invoke<ClearNativeResult>('clear_webview_browsing_data'),
        8000,
        { removedPaths: [], freedBytes: 0, errors: ['Tauri cache cleanup timed out'], lockedPaths: [] }
      );
    } catch (err: any) {
      return {
        removedPaths: [],
        freedBytes: 0,
        errors: [err?.message || String(err)],
        lockedPaths: [],
      };
    }
  }

  if (isNeutralino()) {
    const { Neutralino } = window as any;
    const dirs = await withTimeout(scanNeutralinoLinuxDirs(), 6000, []);
    const allowed = buildNeutralinoAllowedPathSizes(dirs);

    const requested = targetPaths && targetPaths.length > 0
      ? targetPaths.filter((p) => allowed.has(p))
      : Array.from(allowed.keys());

    const removedPaths: string[] = [];
    const lockedPaths: string[] = [];
    let freedBytes = 0;
    const errors: string[] = [];

    for (const target of requested) {
      const approxBytes = allowed.get(target) || 0;
      try {
        const res = await removeNeutralinoPathBestEffort(Neutralino.filesystem, target);
        if (res.removedAny) {
          removedPaths.push(target);
          freedBytes += approxBytes;
        }
        if (res.errors.length > 0) {
          errors.push(...res.errors);
          lockedPaths.push(target);
        }
      } catch (err: any) {
        errors.push(`${target}: ${err?.message || String(err)}`);
        lockedPaths.push(target);
      }
    }

    await withTimeout(
      Neutralino.filesystem.remove('neutralinojs.log').then(() => true),
      1000,
      false
    );

    return { removedPaths, freedBytes, errors, lockedPaths };
  }

  return { removedPaths: [], freedBytes: 0, errors: [], lockedPaths: [] };
}

export async function getCacheBreakdown(): Promise<CacheBreakdown> {
  // 1. Reader Feed Tag Buckets (IndexedDB)
  const buckets = await withTimeout(getAllTagBuckets(), 3500, []);
  const feedPostsCount = buckets.reduce((acc, b) => acc + (b.posts?.length || 0), 0);
  const feedBytes = await estimateItemsByteLengthYielding(buckets, 4);

  // 1b. Profile Cache (IndexedDB + target metadata)
  const profileEntries = await withTimeout(getAllProfileCacheEntries(), 3500, []);
  const profileMetaBytes =
    typeof localStorage !== 'undefined'
      ? utf8ByteLength(localStorage.getItem(STORAGE_KEY_PROFILE_TARGET)) +
        utf8ByteLength(localStorage.getItem(STORAGE_KEY_PROFILE_ACTIVE_TAB)) +
        utf8ByteLength(localStorage.getItem(STORAGE_KEY_PROFILE_FOLLOW_SUBTAB))
      : 0;
  const profileBytes =
    (await estimateItemsByteLengthYielding(profileEntries, 4)) +
    profileMetaBytes;
  const profileCount = profileEntries.length;

  // 2. Curation & Inbox filter cache
  const curationRaw = typeof localStorage !== 'undefined' ? localStorage.getItem('steem_cached_curation_posts') : null;
  const hiddenRaw = typeof localStorage !== 'undefined' ? localStorage.getItem('steem_hidden_replies') : null;
  const curationCount = safeJsonCount(curationRaw) + safeJsonCount(hiddenRaw);
  const curationBytes = utf8ByteLength(curationRaw) + utf8ByteLength(hiddenRaw);

  // 2b. Temporary service localStorage keys (safe ephemeral flags/logs, separate from user settings)
  let tempServiceCount = 0;
  let tempServiceBytes = 0;
  if (typeof localStorage !== 'undefined') {
    for (const key of TEMP_SERVICE_STORAGE_KEYS) {
      const val = localStorage.getItem(key);
      if (val !== null) {
        tempServiceCount += 1;
        tempServiceBytes += utf8ByteLength(val);
      }
    }
  }

  // 3. Pinned posts (Kept-for-later)
  const pinnedRaw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY_PINNED_POSTS) : null;
  const pinnedCount = useReaderStore.getState().pinnedPosts.length || safeJsonCount(pinnedRaw);
  const pinnedBytes = utf8ByteLength(pinnedRaw);

  // 4. Unified Image Cache (IndexedDB)
  const imgStats = await withTimeout(
    getImageCacheStats(),
    3500,
    {
      totalRecords: 0,
      blobCount: 0,
      totalBytes: 0,
      uploadedCount: 0,
      uploadedBytes: 0,
      postCacheCount: 0,
      postCacheBytes: 0,
      stockCount: 0,
      stockBytes: 0,
    }
  );

  // 5. Stock Search + Service Worker CacheStorage
  const stockRaw = typeof localStorage !== 'undefined' ? localStorage.getItem('steem_gallery_cache_results') : null;
  let stockCount = safeJsonCount(stockRaw);
  const stockBytes = utf8ByteLength(stockRaw);
  if (typeof caches !== 'undefined') {
    try {
      const cacheNames = await withTimeout(caches.keys(), 2000, []);
      for (const name of cacheNames) {
        const cache = await withTimeout<Cache | null>(caches.open(name), 1500, null);
        if (cache) {
          const reqs = await withTimeout(cache.keys(), 1500, []);
          stockCount += reqs.length;
        }
      }
    } catch {
      // Ignore CacheStorage inspection errors
    }
  }

  // 6. Native WebView + Linux XDG dirs
  const nativeScan = await scanNativeCacheDirectories();
  const nativeBytes = nativeScan.dirs.reduce(
    (acc, d) => acc + (d.isProtectedInfo ? 0 : d.sizeBytes),
    0
  );
  const nativeFiles = nativeScan.dirs.reduce(
    (acc, d) => acc + (d.isProtectedInfo ? 0 : d.fileCount),
    0
  );

  return {
    feedCache: { bytes: feedBytes, count: feedPostsCount },
    profileCache: { bytes: profileBytes, count: profileCount },
    curationAndInbox: { bytes: curationBytes, count: curationCount },
    tempServiceData: { bytes: tempServiceBytes, count: tempServiceCount },
    pinnedPosts: { bytes: pinnedBytes, count: pinnedCount },
    imageBlobs: {
      bytes: imgStats.postCacheBytes,
      count: imgStats.postCacheCount,
      blobCount: imgStats.postCacheCount,
    },
    galleryReservedImages: {
      bytes: imgStats.uploadedBytes,
      count: imgStats.uploadedCount,
      blobCount: imgStats.uploadedCount,
      uploadedLinksCount: imgStats.uploadedCount,
    },
    stockAndSw: {
      bytes: stockBytes + imgStats.stockBytes,
      count: stockCount + imgStats.stockCount,
      stockBlobCount: imgStats.stockCount,
      stockBlobBytes: imgStats.stockBytes,
    },
    nativeAndLinux: {
      bytes: nativeBytes,
      count: nativeFiles,
      platform: nativeScan.platform,
      dirs: nativeScan.dirs,
    },
    scannedAt: Date.now(),
  };
}

export async function clearSelectedCacheCategories(
  selection: CacheClearSelection,
  selectedNativePaths?: string[]
): Promise<CacheClearSummary> {
  const clearedCategories: string[] = [];
  let freedBytes = 0;
  const errors: string[] = [];
  const lockedPaths: string[] = [];
  let partialBlobCleanup = false;

  if (selection.feedCache) {
    try {
      const buckets = await withTimeout(getAllTagBuckets(), 3000, []);
      if (buckets.length > 0) {
        freedBytes += await estimateItemsByteLengthYielding(buckets, 4);
      }
      await withTimeout(clearReaderTagCache(), 4000, undefined);
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('steem_cached_posts');
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('steem-feed-cache-cleared'));
      }
      clearedCategories.push('feedCache');
    } catch (e: any) {
      errors.push(`feedCache: ${e?.message || String(e)}`);
    }
  }

  if (selection.profileCache) {
    try {
      const profileEntries = await withTimeout(getAllProfileCacheEntries(), 3000, []);
      if (profileEntries.length > 0) {
        freedBytes += await estimateItemsByteLengthYielding(profileEntries, 4);
      }
      if (typeof localStorage !== 'undefined') {
        freedBytes += utf8ByteLength(localStorage.getItem(STORAGE_KEY_PROFILE_TARGET));
      }
      await withTimeout(useReaderProfileStore.getState().clearAllProfileCache(), 4000, undefined);
      useReaderStore.getState().setProfileTargetUser(null);
      clearedCategories.push('profileCache');
    } catch (e: any) {
      errors.push(`profileCache: ${e?.message || String(e)}`);
    }
  }

  if (selection.curationAndInbox) {
    try {
      if (typeof localStorage !== 'undefined') {
        freedBytes += utf8ByteLength(localStorage.getItem('steem_cached_curation_posts'));
        freedBytes += utf8ByteLength(localStorage.getItem('steem_hidden_replies'));
        localStorage.removeItem('steem_cached_curation_posts');
        localStorage.removeItem('steem_hidden_replies');
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('steem-curation-cache-cleared'));
      }
      clearedCategories.push('curationAndInbox');
    } catch (e: any) {
      errors.push(`curationAndInbox: ${e?.message || String(e)}`);
    }
  }

  if (selection.tempServiceData) {
    try {
      if (typeof localStorage !== 'undefined') {
        for (const key of TEMP_SERVICE_STORAGE_KEYS) {
          freedBytes += utf8ByteLength(localStorage.getItem(key));
          localStorage.removeItem(key);
        }
      }
      clearedCategories.push('tempServiceData');
    } catch (e: any) {
      errors.push(`tempServiceData: ${e?.message || String(e)}`);
    }
  }

  if (selection.pinnedPosts) {
    try {
      if (typeof localStorage !== 'undefined') {
        freedBytes += utf8ByteLength(localStorage.getItem(STORAGE_KEY_PINNED_POSTS));
      }
      useReaderStore.getState().clearPinnedPosts();
      clearedCategories.push('pinnedPosts');
    } catch (e: any) {
      errors.push(`pinnedPosts: ${e?.message || String(e)}`);
    }
  }

  if (selection.imageBlobs) {
    try {
      // Reset manually revealed post images in Reader so they do not immediately re-fetch & re-cache blobs
      useReaderStore.getState().setRevealedImages(new Set());

      // STRICT: only clear post_cache — NEVER touch uploaded gallery reserved images here
      const res = await withTimeout(
        clearImageCache({
          onlySources: ['post_cache'],
          removeLinksToo: false,
        }),
        6000,
        { removedBlobs: 0, removedRecords: 0, freedBytes: 0, partialCleanup: false, hasRemainingBlobs: false }
      );
      freedBytes += res.freedBytes;
      if (res.partialCleanup) {
        partialBlobCleanup = true;
      }

      clearedCategories.push('imageBlobs');
    } catch (e: any) {
      errors.push(`imageBlobs: ${e?.message || String(e)}`);
    }
  }

  if (selection.stockAndSw) {
    try {
      const res = await withTimeout(
        clearImageCache({
          onlySources: ['stock'],
          removeLinksToo: false,
        }),
        6000,
        { removedBlobs: 0, removedRecords: 0, freedBytes: 0, partialCleanup: false, hasRemainingBlobs: false }
      );
      freedBytes += res.freedBytes;
      if (res.partialCleanup) {
        partialBlobCleanup = true;
      }

      if (typeof localStorage !== 'undefined') {
        freedBytes += utf8ByteLength(localStorage.getItem('steem_gallery_cache_results'));
        localStorage.removeItem('steem_gallery_cache_results');
      }
      if (typeof caches !== 'undefined') {
        try {
          const cacheKeys = await withTimeout(caches.keys(), 2500, []);
          await withTimeout(
            Promise.all(cacheKeys.map((k) => caches.delete(k))),
            3000,
            []
          );
        } catch {
          // Ignore CacheStorage deletion error
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('steem-stock-cache-cleared'));
      }
      clearedCategories.push('stockAndSw');
    } catch (e: any) {
      errors.push(`stockAndSw: ${e?.message || String(e)}`);
    }
  }

  if (selection.galleryReservedImages) {
    try {
      // STRICT: uploaded gallery images are deleted ONLY when explicitly selected by the user
      const res = await withTimeout(
        clearImageCache({
          onlySources: ['uploaded'],
          removeLinksToo: Boolean(selection.alsoRemoveGalleryLinks),
        }),
        6000,
        { removedBlobs: 0, removedRecords: 0, freedBytes: 0, partialCleanup: false, hasRemainingBlobs: false }
      );
      freedBytes += res.freedBytes;
      if (res.partialCleanup) {
        partialBlobCleanup = true;
      }

      if (selection.alsoRemoveGalleryLinks) {
        if (typeof localStorage !== 'undefined') {
          freedBytes += utf8ByteLength(localStorage.getItem('steem_uploaded_images_v2'));
          freedBytes += utf8ByteLength(localStorage.getItem('steem_editor_source_links'));
          localStorage.removeItem('steem_uploaded_images_v2');
          localStorage.removeItem('steem_editor_source_links');
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('steem-gallery-links-cleared'));
        }
      }
      clearedCategories.push('galleryReservedImages');
    } catch (e: any) {
      errors.push(`galleryReservedImages: ${e?.message || String(e)}`);
    }
  }

  if (selection.nativeAndLinux) {
    try {
      const nativeRes = await withTimeout<ClearNativeResult>(
        clearNativeLinuxDirectories(selectedNativePaths),
        12000,
        { removedPaths: [], freedBytes: 0, errors: ['Native cache cleanup timed out'], lockedPaths: [] }
      );
      freedBytes += nativeRes.freedBytes;
      if (nativeRes.errors.length > 0) {
        errors.push(...nativeRes.errors);
      }
      if (nativeRes.lockedPaths && nativeRes.lockedPaths.length > 0) {
        lockedPaths.push(...nativeRes.lockedPaths);
      }
      clearedCategories.push('nativeAndLinux');
    } catch (e: any) {
      errors.push(`nativeAndLinux: ${e?.message || String(e)}`);
    }
  }

  // Keep Neutralino backup file in sync immediately so deleted cache keys don't reappear on next launch
  await syncNeutralinoBackupNow();

  return {
    clearedCategories,
    freedBytes,
    errors,
    partialBlobCleanup,
    lockedPaths,
  };
}
