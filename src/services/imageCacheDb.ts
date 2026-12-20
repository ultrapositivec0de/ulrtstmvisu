import { getCanonicalImageUrl } from '../utils/postFormatting';

const DB_NAME = 'steem_image_cache_v1';
const DB_VERSION = 1;
const STORE_NAME = 'images';
const MAX_CACHED_BLOB_BYTES = 25 * 1024 * 1024; // 25 MB safety limit per image

export type CachedImageSource = 'uploaded' | 'post_cache' | 'stock';

export interface CachedImageRecord {
  canonicalUrl: string;
  originalName: string;
  serverHashName: string;
  mimeType: string;
  byteSize: number;
  blob?: Blob | null;
  source: CachedImageSource;
  keepLink: boolean;
  exif?: string;
  createdAt: number;
  lastUsedAt: number;
}

export interface ImageCacheStats {
  totalRecords: number;
  blobCount: number;
  totalBytes: number;
  uploadedCount: number;
  uploadedBytes: number;
  postCacheCount: number;
  postCacheBytes: number;
  stockCount: number;
  stockBytes: number;
}

const canonicalToObjectUrl = new Map<string, string>();
const objectUrlToCanonical = new Map<string, string>();
const memoryFallbackRecords = new Map<string, CachedImageRecord>();
const inflightFetches = new Map<string, Promise<CachedImageRecord | null>>();
let cacheClearEpoch = 0;
let activeDbInstance: IDBDatabase | null = null;
let openDbPromise: Promise<IDBDatabase | null> | null = null;

export function emitImageCacheUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('steem-image-cache-updated'));
  }
}

export function extractFilenameFromUrl(url: string): string {
  const canonical = getCanonicalImageUrl(url);
  if (!canonical) return '';
  try {
    const parsed = new URL(canonical);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1] || '';
    if (!last || /^(?:DQm[A-Za-z0-9]{38,}|[A-Za-z0-9]{42,})$/.test(last)) {
      return '';
    }
    try {
      return decodeURIComponent(last);
    } catch {
      return last;
    }
  } catch {
    const clean = canonical.split('?')[0].split('#')[0];
    const parts = clean.split('/').filter(Boolean);
    const last = parts[parts.length - 1] || '';
    if (!last || /^(?:DQm[A-Za-z0-9]{38,}|[A-Za-z0-9]{42,})$/.test(last)) {
      return '';
    }
    try {
      return decodeURIComponent(last);
    } catch {
      return last;
    }
  }
}

export function extractServerHashName(url: string): string {
  const canonical = getCanonicalImageUrl(url);
  if (!canonical) return '';
  try {
    const parsed = new URL(canonical);
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length >= 2 && /^DQm|^[A-Za-z0-9]{20,}/.test(segments[segments.length - 2])) {
      let filePart = segments[segments.length - 1];
      try {
        filePart = decodeURIComponent(filePart);
      } catch {
        // keep encoded segment if malformed
      }
      return `${segments[segments.length - 2]}/${filePart}`;
    }
    const last = segments[segments.length - 1] || canonical;
    try {
      return decodeURIComponent(last);
    } catch {
      return last;
    }
  } catch {
    const clean = canonical.split('?')[0];
    const parts = clean.split('/').filter(Boolean);
    return parts[parts.length - 1] || clean;
  }
}

function getBareSteemHashUrl(canonicalUrl: string): string | null {
  const match = canonicalUrl.match(
    /^(https?:\/\/(?:cdn\.)?steemitimages\.com\/(?:DQm[A-Za-z0-9]{38,}|[A-Za-z0-9]{42,}))\/[^/?#]+/i
  );
  return match ? match[1] : null;
}

function revokeObjectUrlForCanonical(canonicalUrl: string): void {
  const existing = canonicalToObjectUrl.get(canonicalUrl);
  if (existing) {
    objectUrlToCanonical.delete(existing);
    canonicalToObjectUrl.delete(canonicalUrl);
    try {
      URL.revokeObjectURL(existing);
    } catch {
      // ignore revoke errors
    }
  }
}

function getOrCreateObjectUrl(canonicalUrl: string, blob: Blob): string {
  const existing = canonicalToObjectUrl.get(canonicalUrl);
  if (existing) return existing;
  const objUrl = URL.createObjectURL(blob);
  canonicalToObjectUrl.set(canonicalUrl, objUrl);
  objectUrlToCanonical.set(objUrl, canonicalUrl);
  return objUrl;
}

export function restoreCanonicalUrl(urlOrBlob: string): string {
  if (!urlOrBlob) return '';
  const trimmed = urlOrBlob.trim();
  const mapped = objectUrlToCanonical.get(trimmed);
  if (mapped) return getCanonicalImageUrl(mapped);
  return getCanonicalImageUrl(trimmed);
}

/**
 * Resolves the complete canonical HTTP(S) image URL from an <img> element,
 * preferring data-canonical-src and raw src attribute over cached blob: ObjectURLs,
 * and unwrapping resize proxy prefixes.
 */
export function resolveCanonicalImgFromElement(img: HTMLImageElement | null | undefined): string {
  if (!img) return '';
  const attrCanonical = img.getAttribute('data-canonical-src');
  const attrSrc = img.getAttribute('src');
  const candidates = [attrCanonical, attrSrc, img.currentSrc, img.src];
  for (const raw of candidates) {
    if (!raw) continue;
    const restored = restoreCanonicalUrl(raw);
    if (restored && !restored.startsWith('blob:') && !restored.startsWith('data:')) {
      return getCanonicalImageUrl(restored);
    }
  }
  const fallback = attrCanonical || attrSrc || img.src || '';
  return getCanonicalImageUrl(restoreCanonicalUrl(fallback));
}

/**
 * Guarantees that any cached blob: ObjectURL in Markdown/HTML is restored back to its
 * canonical HTTP(S) server URL before saving drafts, exporting files, or publishing.
 */
export function sanitizeContentImageUrls(content: string): string {
  if (!content) return '';
  let result = content;
  if (objectUrlToCanonical.size > 0 && result.includes('blob:')) {
    objectUrlToCanonical.forEach((canonical, objUrl) => {
      if (result.includes(objUrl)) {
        result = result.split(objUrl).join(canonical);
      }
    });
  }
  return result;
}

function closeImageCacheDb(): void {
  if (activeDbInstance) {
    try {
      activeDbInstance.close();
    } catch {
      // ignore close errors
    }
    activeDbInstance = null;
  }
  openDbPromise = null;
}

function openImageCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (activeDbInstance) {
    return Promise.resolve(activeDbInstance);
  }
  if (openDbPromise) {
    return openDbPromise;
  }

  openDbPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!db) {
        openDbPromise = null;
      }
      resolve(db);
    };

    const timer = setTimeout(() => finish(null), 3000);

    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'canonicalUrl' });
          store.createIndex('originalName', 'originalName', { unique: false });
          store.createIndex('source', 'source', { unique: false });
          store.createIndex('lastUsedAt', 'lastUsedAt', { unique: false });
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        activeDbInstance = db;
        db.onversionchange = () => {
          closeImageCacheDb();
        };
        db.onclose = () => {
          if (activeDbInstance === db) {
            activeDbInstance = null;
            openDbPromise = null;
          }
        };
        finish(db);
      };
      req.onerror = () => finish(null);
      req.onblocked = () => finish(null);
    } catch {
      finish(null);
    }
  });

  return openDbPromise;
}

function deleteImageCacheDatabase(): Promise<boolean> {
  closeImageCacheDb();
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => finish(false), 3000);

    try {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => finish(true);
      req.onerror = () => finish(false);
      req.onblocked = () => finish(false);
    } catch {
      finish(false);
    }
  });
}

export async function getCachedImage(rawUrl: string): Promise<CachedImageRecord | null> {
  const canonicalUrl = restoreCanonicalUrl(rawUrl);
  if (!canonicalUrl || canonicalUrl.startsWith('blob:') || canonicalUrl.startsWith('data:')) {
    return null;
  }

  const mem = memoryFallbackRecords.get(canonicalUrl);
  const db = await openImageCacheDb();
  if (!db) return mem || null;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: CachedImageRecord | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => finish(mem || null), 3000);

    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(canonicalUrl);
      req.onsuccess = () => {
        const res = req.result as CachedImageRecord | undefined;
        if (res) {
          memoryFallbackRecords.set(canonicalUrl, res);
          finish(res);
        } else {
          finish(mem || null);
        }
      };
      req.onerror = () => finish(mem || null);
      tx.onabort = () => finish(mem || null);
    } catch {
      finish(mem || null);
    }
  });
}

export async function getAllCachedImages(): Promise<CachedImageRecord[]> {
  const db = await openImageCacheDb();
  if (!db) {
    return Array.from(memoryFallbackRecords.values()).sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: CachedImageRecord[]) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(
      () => finish(Array.from(memoryFallbackRecords.values()).sort((a, b) => b.lastUsedAt - a.lastUsedAt)),
      3500
    );

    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? (req.result as CachedImageRecord[]) : [];
        list.forEach((item) => {
          if (item?.canonicalUrl) {
            memoryFallbackRecords.set(item.canonicalUrl, item);
          }
        });
        list.sort((a, b) => (b.lastUsedAt || b.createdAt || 0) - (a.lastUsedAt || a.createdAt || 0));
        finish(list);
      };
      req.onerror = () => {
        finish(Array.from(memoryFallbackRecords.values()).sort((a, b) => b.lastUsedAt - a.lastUsedAt));
      };
      tx.onabort = () => {
        finish(Array.from(memoryFallbackRecords.values()).sort((a, b) => b.lastUsedAt - a.lastUsedAt));
      };
    } catch {
      finish(Array.from(memoryFallbackRecords.values()).sort((a, b) => b.lastUsedAt - a.lastUsedAt));
    }
  });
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
    if (legacyBareRecord) {
      existing = legacyBareRecord;
    }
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

  const db = await openImageCacheDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(record);
        if (legacyBareRecord && bareHashKey) {
          store.delete(bareHashKey);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  if (!params.silent) {
    emitImageCacheUpdated();
  }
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
  source: CachedImageSource = 'post_cache'
): Promise<CachedImageRecord | null> {
  const canonicalUrl = restoreCanonicalUrl(rawUrl);
  if (!canonicalUrl || !/^https?:\/\//i.test(canonicalUrl)) return null;

  const existing = await getCachedImage(canonicalUrl);
  if (existing?.blob && existing.blob.size > 0) {
    return existing;
  }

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
          const res = await fetch(candidate, { mode: 'cors', credentials: 'omit' });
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

export function getCachedDisplayUrlSync(rawUrl: string): string {
  const canonical = restoreCanonicalUrl(rawUrl);
  return canonicalToObjectUrl.get(canonical) || rawUrl;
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

  const db = await openImageCacheDb();
  if (db) {
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(finish, 3000);
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(updated);
        tx.oncomplete = finish;
        tx.onerror = finish;
        tx.onabort = finish;
      } catch {
        finish();
      }
    });
  }
  emitImageCacheUpdated();
}

export async function deleteCachedImageFull(rawUrl: string): Promise<void> {
  const canonicalUrl = restoreCanonicalUrl(rawUrl);
  if (!canonicalUrl) return;
  revokeObjectUrlForCanonical(canonicalUrl);
  memoryFallbackRecords.delete(canonicalUrl);

  const db = await openImageCacheDb();
  if (db) {
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(finish, 3000);
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(canonicalUrl);
        tx.oncomplete = finish;
        tx.onerror = finish;
        tx.onabort = finish;
      } catch {
        finish();
      }
    });
  }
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
      if (item.blob && item.blob.size > 0) {
        hasBlobLeftInKeptRecords = true;
      }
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

  // Physically delete the IndexedDB database when no blobs remain to force WebKitGTK/Neutralino
  // to unlink all on-disk .blob files immediately, then restore metadata-only kept links if any.
  let dbClearedPhysically = false;
  if (!hasBlobLeftInKeptRecords) {
    dbClearedPhysically = await deleteImageCacheDatabase();
  }

  if (dbClearedPhysically) {
    if (recordsToKeep.length > 0) {
      const freshDb = await openImageCacheDb();
      if (freshDb) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolve();
          };
          const timer = setTimeout(finish, 3000);
          try {
            const tx = freshDb.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            for (const rec of recordsToKeep) {
              store.put(rec);
            }
            tx.oncomplete = finish;
            tx.onerror = finish;
            tx.onabort = finish;
          } catch {
            finish();
          }
        });
      }
    }
  } else {
    const db = await openImageCacheDb();
    if (db) {
      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(finish, 3500);
        try {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.clear();
          for (const rec of recordsToKeep) {
            store.put(rec);
          }
          tx.oncomplete = finish;
          tx.onerror = finish;
          tx.onabort = finish;
        } catch {
          finish();
        }
      });
    }
  }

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

/**
 * Hydrates <img> elements inside Preview/WYSIWYG/Reader containers with locally cached
 * blob ObjectURLs when available (zero redundant network load), while always preserving
 * data-canonical-src so Markdown/export/publish only ever serialize HTTP(S) URLs.
 */
export async function hydrateCachedImagesInContainer(
  container: HTMLElement | null,
  options?: { cacheOnLoad?: boolean; source?: CachedImageSource }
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
        cacheImageFromUrlIfMissing(canonical, img.getAttribute('alt') || undefined, options.source || 'post_cache').catch(() => {});
      }
    })
  );
}
