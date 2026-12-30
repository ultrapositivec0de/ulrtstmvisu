import { fetchWithTimeout } from '../utils/fetchWithTimeout';
import {
  type CachedImageRecord,
  type CachedImageSource,
  type ImageCacheStats,
  canonicalToObjectUrl,
  emitImageCacheUpdated,
  extractFilenameFromUrl,
  extractServerHashName,
  getBareSteemHashUrl,
  getOrCreateObjectUrl,
  restoreCanonicalUrl,
  revokeObjectUrlForCanonical,
} from './media/imageCache/imageCacheUrlUtils';
import {
  deleteImageCacheDatabase,
  idbDeleteRecord,
  idbGetAllRecords,
  idbGetRecord,
  idbPutRecord,
  idbReplaceAllRecords,
  memoryFallbackRecords,
} from './media/imageCache/imageCacheIdbStore';

export type {
  CachedImageRecord,
  CachedImageSource,
  ImageCacheStats,
} from './media/imageCache/imageCacheUrlUtils';

export {
  emitImageCacheUpdated,
  extractFilenameFromUrl,
  extractServerHashName,
  getCachedDisplayUrlSync,
  resolveCanonicalImgFromElement,
  restoreCanonicalUrl,
  sanitizeContentImageUrls,
} from './media/imageCache/imageCacheUrlUtils';

const MAX_CACHED_BLOB_BYTES = 25 * 1024 * 1024;
const inflightFetches = new Map<string, Promise<CachedImageRecord | null>>();
let cacheClearEpoch = 0;

export async function getCachedImage(rawUrl: string): Promise<CachedImageRecord | null> {
  const canonicalUrl = restoreCanonicalUrl(rawUrl);
  if (!canonicalUrl || canonicalUrl.startsWith('blob:') || canonicalUrl.startsWith('data:')) {
    return null;
  }
  return idbGetRecord(canonicalUrl);
}

export async function getAllCachedImages(): Promise<CachedImageRecord[]> {
  return idbGetAllRecords();
}

export async function upsertCachedImage(params: {
  url: string;
  originalName?: string;
  blob?: Blob | null;
  source?: CachedImageSource;
  keepLink?: boolean;
  exif?: string;
  silent?: boolean;
}): Promise<CachedImageRecord | null> {
  const canonicalUrl = restoreCanonicalUrl(params.url);
  if (!canonicalUrl || !/^https?:\/\//i.test(canonicalUrl)) {
    return null;
  }

  let existing = await getCachedImage(canonicalUrl);
  const bareHashKey = getBareSteemHashUrl(canonicalUrl);
  let legacyBareRecord: CachedImageRecord | null = null;
  if (!existing && bareHashKey && bareHashKey !== canonicalUrl) {
    legacyBareRecord = await getCachedImage(bareHashKey);
    if (legacyBareRecord) existing = legacyBareRecord;
  }

  const now = Date.now();
  const serverHashName = extractServerHashName(canonicalUrl);
  const urlFilename = extractFilenameFromUrl(canonicalUrl);

  const chosenBlob = params.blob !== undefined ? params.blob : (existing?.blob ?? null);
  if (params.blob !== undefined && existing?.blob !== params.blob) {
    revokeObjectUrlForCanonical(canonicalUrl);
  }

  const isUsefulName = (name?: string) => {
    if (!name) return false;
    const trimmed = name.trim();
    const lower = trimmed.toLowerCase();
    if (!trimmed) return false;
    if (lower === 'image' || lower === 'image.jpg' || lower === 'image.png' || lower === 'photo') return false;
    if (trimmed === serverHashName) return false;
    if (/^(?:DQm[A-Za-z0-9]{38,}|[A-Za-z0-9]{42,})$/.test(trimmed)) return false;
    return true;
  };

  const resolvedOriginalName = isUsefulName(params.originalName)
    ? params.originalName!.trim()
    : isUsefulName(existing?.originalName)
      ? existing!.originalName.trim()
      : (urlFilename || params.originalName?.trim() || existing?.originalName || serverHashName || 'image');

  const resolvedSource: CachedImageSource =
    existing?.source === 'uploaded'
      ? 'uploaded'
      : (params.source || existing?.source || 'post_cache');

  const record: CachedImageRecord = {
    canonicalUrl,
    originalName: resolvedOriginalName,
    serverHashName,
    mimeType: chosenBlob?.type || existing?.mimeType || 'image/jpeg',
    byteSize: chosenBlob ? chosenBlob.size : 0,
    blob: chosenBlob,
    source: resolvedSource,
    keepLink: params.keepLink !== undefined ? params.keepLink : (existing?.keepLink ?? resolvedSource === 'uploaded'),
    exif: params.exif !== undefined ? params.exif : existing?.exif,
    createdAt: existing?.createdAt || now,
    lastUsedAt: now,
  };

  memoryFallbackRecords.set(canonicalUrl, record);
  if (legacyBareRecord && bareHashKey) {
    revokeObjectUrlForCanonical(bareHashKey);
    memoryFallbackRecords.delete(bareHashKey);
  }

  await idbPutRecord(record, legacyBareRecord ? bareHashKey : null);

  if (!params.silent) emitImageCacheUpdated();
  return record;
}

export async function markCachedImageUsed(rawUrl: string): Promise<void> {
  const existing = await getCachedImage(rawUrl);
  if (!existing) return;
  await upsertCachedImage({
    url: existing.canonicalUrl,
    originalName: existing.originalName,
    blob: existing.blob,
    source: existing.source,
    keepLink: existing.keepLink,
    exif: existing.exif,
    silent: true,
  });
}

export async function cacheImageFromUrlIfMissing(
  rawUrl: string,
  originalName?: string,
  source: CachedImageSource = 'post_cache',
): Promise<CachedImageRecord | null> {
  const canonicalUrl = restoreCanonicalUrl(rawUrl);
  if (!canonicalUrl || !/^https?:\/\//i.test(canonicalUrl)) return null;

  const existing = await getCachedImage(canonicalUrl);
  if (existing?.blob && existing.blob.size > 0) return existing;

  const inflight = inflightFetches.get(canonicalUrl);
  if (inflight) return inflight;

  const startEpoch = cacheClearEpoch;
  const task = (async (): Promise<CachedImageRecord | null> => {
    try {
      let blob: Blob | null = null;
      const candidates = [canonicalUrl];
      if (!canonicalUrl.includes('steemitimages.com/')) {
        candidates.push(`https://steemitimages.com/0x0/${canonicalUrl}`);
      }

      for (const candidate of candidates) {
        if (startEpoch !== cacheClearEpoch) return null;
        try {
          const res = await fetchWithTimeout(candidate, { mode: 'cors', credentials: 'omit' }, 15000);
          if (res.ok) {
            const b = await res.blob();
            if (b.size > 0 && b.size <= MAX_CACHED_BLOB_BYTES && (b.type.startsWith('image/') || b.type === 'application/octet-stream')) {
              blob = b;
              break;
            }
          }
        } catch {
          // try next candidate
        }
      }

      if (!blob || startEpoch !== cacheClearEpoch) return null;

      return await upsertCachedImage({
        url: canonicalUrl,
        originalName: originalName || existing?.originalName,
        blob,
        source,
      });
    } finally {
      inflightFetches.delete(canonicalUrl);
    }
  })();

  inflightFetches.set(canonicalUrl, task);
  return task;
}

export async function getCachedDisplayUrl(rawUrl: string): Promise<string> {
  const canonical = restoreCanonicalUrl(rawUrl);
  if (!canonical || !/^https?:\/\//i.test(canonical)) return rawUrl;

  const memObj = canonicalToObjectUrl.get(canonical);
  if (memObj) return memObj;

  const rec = await getCachedImage(canonical);
  if (rec?.blob && rec.blob.size > 0) {
    return getOrCreateObjectUrl(canonical, rec.blob);
  }
  return rawUrl;
}

export async function removeImageBlobOnly(rawUrl: string): Promise<void> {
  const canonicalUrl = restoreCanonicalUrl(rawUrl);
  if (!canonicalUrl) return;
  revokeObjectUrlForCanonical(canonicalUrl);

  const existing = await getCachedImage(canonicalUrl);
  if (!existing) return;

  const updated: CachedImageRecord = {
    ...existing,
    blob: null,
    byteSize: 0,
    lastUsedAt: Date.now(),
  };
  memoryFallbackRecords.set(canonicalUrl, updated);
  await idbPutRecord(updated);
  emitImageCacheUpdated();
}

export async function deleteCachedImageFull(rawUrl: string): Promise<void> {
  const canonicalUrl = restoreCanonicalUrl(rawUrl);
  if (!canonicalUrl) return;
  revokeObjectUrlForCanonical(canonicalUrl);
  memoryFallbackRecords.delete(canonicalUrl);
  await idbDeleteRecord(canonicalUrl);
  emitImageCacheUpdated();
}

export async function clearImageCache(options?: {
  removeLinksToo?: boolean;
  onlySources?: CachedImageSource[];
}): Promise<{
  removedBlobs: number;
  removedRecords: number;
  freedBytes: number;
  partialCleanup: boolean;
  hasRemainingBlobs: boolean;
}> {
  cacheClearEpoch += 1;
  inflightFetches.clear();

  const all = await getAllCachedImages();
  const removeLinksToo = Boolean(options?.removeLinksToo);
  const sources = options?.onlySources;

  let removedBlobs = 0;
  let removedRecords = 0;
  let freedBytes = 0;

  const recordsToKeep: CachedImageRecord[] = [];
  let hasBlobLeftInKeptRecords = false;

  for (const item of all) {
    const matchesFilter = !sources || sources.includes(item.source);
    if (!matchesFilter) {
      recordsToKeep.push(item);
      if (item.blob && item.blob.size > 0) hasBlobLeftInKeptRecords = true;
      continue;
    }

    if (item.blob && item.blob.size > 0) {
      removedBlobs++;
      freedBytes += item.byteSize || item.blob.size;
    }

    revokeObjectUrlForCanonical(item.canonicalUrl);

    if (removeLinksToo || !item.keepLink) {
      memoryFallbackRecords.delete(item.canonicalUrl);
      removedRecords++;
    } else {
      const stripped: CachedImageRecord = {
        ...item,
        blob: null,
        byteSize: 0,
        lastUsedAt: Date.now(),
      };
      memoryFallbackRecords.set(item.canonicalUrl, stripped);
      recordsToKeep.push(stripped);
    }
  }

  let dbClearedPhysically = false;
  if (!hasBlobLeftInKeptRecords) {
    dbClearedPhysically = await deleteImageCacheDatabase();
  }
  await idbReplaceAllRecords(recordsToKeep, dbClearedPhysically);

  emitImageCacheUpdated();
  return {
    removedBlobs,
    removedRecords,
    freedBytes,
    partialCleanup: Boolean(sources && sources.length > 0 && hasBlobLeftInKeptRecords),
    hasRemainingBlobs: hasBlobLeftInKeptRecords,
  };
}

export async function getImageCacheStats(): Promise<ImageCacheStats> {
  const all = await getAllCachedImages();
  const stats: ImageCacheStats = {
    totalRecords: all.length,
    blobCount: 0,
    totalBytes: 0,
    uploadedCount: 0,
    uploadedBytes: 0,
    postCacheCount: 0,
    postCacheBytes: 0,
    stockCount: 0,
    stockBytes: 0,
  };

  for (const item of all) {
    const size = item.blob ? (item.byteSize || item.blob.size) : 0;
    if (size > 0) {
      stats.blobCount++;
      stats.totalBytes += size;
    }
    if (item.source === 'uploaded') {
      stats.uploadedCount++;
      stats.uploadedBytes += size;
    } else if (item.source === 'stock') {
      stats.stockCount++;
      stats.stockBytes += size;
    } else {
      stats.postCacheCount++;
      stats.postCacheBytes += size;
    }
  }

  return stats;
}

export async function hydrateCachedImagesInContainer(
  container: HTMLElement | null,
  options?: { cacheOnLoad?: boolean; source?: CachedImageSource },
): Promise<void> {
  if (!container) return;
  const imgs = Array.from(container.querySelectorAll('img')) as HTMLImageElement[];
  if (imgs.length === 0) return;

  await Promise.all(
    imgs.map(async (img) => {
      const attrCanonical = img.getAttribute('data-canonical-src');
      const rawSrc = attrCanonical || img.getAttribute('src') || '';
      if (!rawSrc || rawSrc.startsWith('data:')) return;

      const canonical = restoreCanonicalUrl(rawSrc);
      if (!canonical || !/^https?:\/\//i.test(canonical)) return;

      if (img.getAttribute('data-canonical-src') !== canonical) {
        img.setAttribute('data-canonical-src', canonical);
      }

      const cachedObjUrl = await getCachedDisplayUrl(canonical);
      if (cachedObjUrl && cachedObjUrl.startsWith('blob:')) {
        if (img.getAttribute('src') !== cachedObjUrl) {
          img.setAttribute('src', cachedObjUrl);
        }
        return;
      }

      if (options?.cacheOnLoad) {
        cacheImageFromUrlIfMissing(
          canonical,
          img.getAttribute('alt') || undefined,
          options.source || 'post_cache',
        ).catch(() => {});
      }
    }),
  );
}
