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

export function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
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

export function utf8ByteLength(raw: string | null | undefined): number {
  if (!raw) return 0;
  try {
    return new Blob([raw]).size;
  } catch {
    return raw.length * 2;
  }
}

export async function estimateItemsByteLengthYielding(
  items: unknown[],
  chunkSize = 4,
): Promise<number> {
  if (!Array.isArray(items) || items.length === 0) return 0;
  let totalBytes = 2;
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

export function safeJsonCount(raw: string | null | undefined): number {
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

export function formatCacheError(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
