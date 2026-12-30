import { getNeutralinoBackupStats, isNeutralino, isTauri } from '../nativeService';
import {
  type CachePathSize,
  type ClearNativeResult,
  type LinuxCacheDirEntry,
  formatCacheError,
  withTimeout,
} from './cacheTypesAndUtils';

interface NeutralinoDirEntry {
  entry?: string;
  type?: 'FILE' | 'DIRECTORY' | string;
}

interface NeutralinoFsApi {
  readDirectory: (path: string) => Promise<NeutralinoDirEntry[]>;
  getStats: (path: string) => Promise<{ size?: number } | null>;
  remove: (path: string) => Promise<unknown>;
}

interface NeutralinoWindow extends Window {
  NL_APPID?: string;
  NL_ARGS?: string[];
  Neutralino?: {
    os?: {
      getPath: (key: string) => Promise<string>;
      getEnv: (key: string) => Promise<string>;
    };
    filesystem?: NeutralinoFsApi;
  };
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

function getNeutralinoRuntimeAppIds(): string[] {
  const ids = new Set<string>(KNOWN_LINUX_APP_IDS);
  if (typeof window !== 'undefined') {
    const win = window as NeutralinoWindow;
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

async function scanNeutralinoDirStats(
  fsApi: NeutralinoFsApi,
  dirPath: string,
  depth = 0,
  budget = { statsCalls: 0, maxStatsCalls: 300, deadline: Date.now() + 3000 },
): Promise<{ sizeBytes: number; fileCount: number }> {
  if (depth > 4 || Date.now() > budget.deadline) {
    return { sizeBytes: 0, fileCount: 0 };
  }
  try {
    const entries = await withTimeout<NeutralinoDirEntry[] | null>(fsApi.readDirectory(dirPath), 1500, null);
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

    const remainingBudget = Math.max(0, budget.maxStatsCalls - budget.statsCalls);
    const toStat = filePaths.slice(0, remainingBudget);
    budget.statsCalls += toStat.length;

    const BATCH_SIZE = 12;
    for (let i = 0; i < toStat.length; i += BATCH_SIZE) {
      if (Date.now() > budget.deadline) break;
      const chunk = toStat.slice(i, i + BATCH_SIZE);
      const statsList = await Promise.all(
        chunk.map((fp) => withTimeout<{ size?: number } | null>(fsApi.getStats(fp), 800, null)),
      );
      for (const st of statsList) {
        if (st?.size) sizeBytes += Number(st.size);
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
  fsApi: NeutralinoFsApi,
  dirPath: string,
  depth: number,
  isCacheRoot: boolean,
  out: string[],
  deadline: number,
): Promise<void> {
  if (depth > 5 || Date.now() > deadline) return;
  try {
    const entries = await withTimeout<NeutralinoDirEntry[] | null>(fsApi.readDirectory(dirPath), 1500, null);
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
  const win = window as NeutralinoWindow;
  const neu = win.Neutralino;
  if (!neu?.os || !neu?.filesystem) return [];

  const results: LinuxCacheDirEntry[] = [];
  const homeDir = await withTimeout<string>(neu.os.getPath('home'), 1500, '');
  const xdgCache = await withTimeout<string>(neu.os.getEnv('XDG_CACHE_HOME'), 1500, '');
  const xdgData = await withTimeout<string>(neu.os.getEnv('XDG_DATA_HOME'), 1500, '');

  const cacheRoot = (xdgCache || (homeDir ? `${homeDir}/.cache` : '')).replace(/\/+$/, '');
  const dataRoot = (xdgData || (homeDir ? `${homeDir}/.local/share` : '')).replace(/\/+$/, '');
  const seenBases = new Set<string>();
  const runtimeAppId =
    typeof win.NL_APPID === 'string' && win.NL_APPID.trim()
      ? win.NL_APPID.trim()
      : 'org.ultraeditor.neutralino';

  const checkBase = async (id: string, label: string, base: string, isCacheRoot: boolean) => {
    const cleanBase = base.replace(/\/+$/, '');
    if (!cleanBase || seenBases.has(cleanBase)) return;
    seenBases.add(cleanBase);

    const cachePaths: string[] = [];
    await collectNeutralinoSafeCacheSubdirs(neu.filesystem!, cleanBase, 0, isCacheRoot, cachePaths, Date.now() + 4000);
    if (cachePaths.length === 0) return;

    let totalBytes = 0;
    let totalFiles = 0;
    const cachePathSizes: CachePathSize[] = [];
    const budget = { statsCalls: 0, maxStatsCalls: 300, deadline: Date.now() + 3500 };

    for (const full of cachePaths) {
      if (Date.now() > budget.deadline) break;
      const stats = await scanNeutralinoDirStats(neu.filesystem!, full, 0, budget);
      totalBytes += stats.sizeBytes;
      totalFiles += stats.fileCount;
      cachePathSizes.push({ path: full, sizeBytes: stats.sizeBytes, fileCount: stats.fileCount });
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

  for (const id of getNeutralinoRuntimeAppIds()) {
    if (cacheRoot) await checkBase(id, `~/.cache/${id}`, `${cacheRoot}/${id}`, true);
    if (dataRoot) await checkBase(id, `~/.local/share/${id}`, `${dataRoot}/${id}`, false);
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
  fsApi: NeutralinoFsApi,
  target: string,
  depth = 0,
): Promise<{ removedAny: boolean; errors: string[] }> {
  const directOk = await withTimeout(fsApi.remove(target).then(() => true), 6000, false);
  if (directOk) return { removedAny: true, errors: [] };
  if (depth >= 4) return { removedAny: false, errors: [`${target}: remove failed or timed out`] };

  const entries = await withTimeout<NeutralinoDirEntry[] | null>(fsApi.readDirectory(target), 1500, null);
  if (!Array.isArray(entries)) return { removedAny: false, errors: [] };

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
      const fileOk = await withTimeout(fsApi.remove(childPath).then(() => true), 2000, false);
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
      const dirs = await withTimeout<LinuxCacheDirEntry[]>(invoke<LinuxCacheDirEntry[]>('scan_linux_cache_dirs'), 5000, []);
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
      d.cachePathSizes.forEach((sub) => allowed.set(sub.path, Math.max(0, sub.sizeBytes || 0)));
      d.cachePaths.forEach((p) => {
        if (!allowed.has(p)) allowed.set(p, 0);
      });
      return;
    }
    const perPathFallback = d.cachePaths.length > 0 ? Math.round(d.sizeBytes / d.cachePaths.length) : 0;
    d.cachePaths.forEach((p) => allowed.set(p, perPathFallback));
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
          { removedPaths: [], freedBytes: 0, errors: ['Tauri cache cleanup timed out'], lockedPaths: [] },
        );
      }
      return await withTimeout<ClearNativeResult>(
        invoke<ClearNativeResult>('clear_webview_browsing_data'),
        8000,
        { removedPaths: [], freedBytes: 0, errors: ['Tauri cache cleanup timed out'], lockedPaths: [] },
      );
    } catch (err: unknown) {
      return { removedPaths: [], freedBytes: 0, errors: [formatCacheError(err)], lockedPaths: [] };
    }
  }

  if (isNeutralino()) {
    const neu = (window as NeutralinoWindow).Neutralino;
    if (!neu?.filesystem) {
      return { removedPaths: [], freedBytes: 0, errors: [], lockedPaths: [] };
    }
    const dirs = await withTimeout(scanNeutralinoLinuxDirs(), 6000, []);
    const allowed = buildNeutralinoAllowedPathSizes(dirs);
    const requested = targetPaths && targetPaths.length > 0 ? targetPaths.filter((p) => allowed.has(p)) : Array.from(allowed.keys());

    const removedPaths: string[] = [];
    const lockedPaths: string[] = [];
    let freedBytes = 0;
    const errors: string[] = [];

    for (const target of requested) {
      const approxBytes = allowed.get(target) || 0;
      try {
        const res = await removeNeutralinoPathBestEffort(neu.filesystem, target);
        if (res.removedAny) {
          removedPaths.push(target);
          freedBytes += approxBytes;
        }
        if (res.errors.length > 0) {
          errors.push(...res.errors);
          lockedPaths.push(target);
        }
      } catch (err: unknown) {
        errors.push(`${target}: ${formatCacheError(err)}`);
        lockedPaths.push(target);
      }
    }

    await withTimeout(neu.filesystem.remove('neutralinojs.log').then(() => true), 1000, false);
    return { removedPaths, freedBytes, errors, lockedPaths };
  }

  return { removedPaths: [], freedBytes: 0, errors: [], lockedPaths: [] };
}
