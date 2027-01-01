import { clearLegacyFeedPostsStorage, clearReaderTagCache, getAllTagBuckets } from './readerCacheDb';
import { getAllProfileCacheEntries } from './profileCacheDb';
import { clearImageCache, getImageCacheStats } from './imageCacheDb';
import {
  useReaderStore,
  STORAGE_KEY_PINNED_POSTS,
  STORAGE_KEY_HIDDEN_REPLIES,
} from '../store/readerStore';
import {
  clearCurationPostsCache,
  STORAGE_KEY_CURATION_CACHE,
} from './reader/curationCacheStorage';
import {
  clearEditorGalleryLinksStorage,
  clearGallerySearchCache,
  STORAGE_KEY_GALLERY_SEARCH_CACHE,
  STORAGE_KEY_SOURCE_LINKS,
  STORAGE_KEY_UPLOADED_IMAGES,
} from './gallery/galleryCacheStorage';
import {
  useReaderProfileStore,
  STORAGE_KEY_PROFILE_TARGET,
  STORAGE_KEY_PROFILE_ACTIVE_TAB,
  STORAGE_KEY_PROFILE_FOLLOW_SUBTAB,
} from '../store/readerProfileStore';
import { syncNeutralinoBackupNow } from './nativeService';
import {
  type CacheBreakdown,
  type CacheClearSelection,
  type CacheClearSummary,
  type ClearNativeResult,
  TEMP_SERVICE_STORAGE_KEYS,
  estimateItemsByteLengthYielding,
  formatCacheError,
  safeJsonCount,
  utf8ByteLength,
  withTimeout,
} from './cache/cacheTypesAndUtils';
import {
  clearNativeLinuxDirectories,
  scanNativeCacheDirectories,
} from './cache/nativeLinuxCacheService';

export * from './cache/cacheTypesAndUtils';
export {
  buildNeutralinoAllowedPathSizes,
  clearNativeLinuxDirectories,
  computeSafeImageHttpCacheTargets,
  scanNativeCacheDirectories,
} from './cache/nativeLinuxCacheService';

export async function getCacheBreakdown(): Promise<CacheBreakdown> {
  const buckets = await withTimeout(getAllTagBuckets(), 3500, []);
  const feedPostsCount = buckets.reduce((acc, b) => acc + (b.posts?.length || 0), 0);
  const feedBytes = await estimateItemsByteLengthYielding(buckets, 4);

  const profileEntries = await withTimeout(getAllProfileCacheEntries(), 3500, []);
  const profileMetaBytes =
    typeof localStorage !== 'undefined'
      ? utf8ByteLength(localStorage.getItem(STORAGE_KEY_PROFILE_TARGET)) +
        utf8ByteLength(localStorage.getItem(STORAGE_KEY_PROFILE_ACTIVE_TAB)) +
        utf8ByteLength(localStorage.getItem(STORAGE_KEY_PROFILE_FOLLOW_SUBTAB))
      : 0;
  const profileBytes = (await estimateItemsByteLengthYielding(profileEntries, 4)) + profileMetaBytes;
  const profileCount = profileEntries.length;

  const curationRaw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY_CURATION_CACHE) : null;
  const hiddenRaw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY_HIDDEN_REPLIES) : null;
  const curationCount = safeJsonCount(curationRaw) + safeJsonCount(hiddenRaw);
  const curationBytes = utf8ByteLength(curationRaw) + utf8ByteLength(hiddenRaw);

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

  const pinnedRaw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY_PINNED_POSTS) : null;
  const pinnedCount = useReaderStore.getState().pinnedPosts.length || safeJsonCount(pinnedRaw);
  const pinnedBytes = utf8ByteLength(pinnedRaw);

  const imgStats = await withTimeout(getImageCacheStats(), 3500, {
    totalRecords: 0,
    blobCount: 0,
    totalBytes: 0,
    uploadedCount: 0,
    uploadedBytes: 0,
    postCacheCount: 0,
    postCacheBytes: 0,
    stockCount: 0,
    stockBytes: 0,
  });

  const stockRaw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY_GALLERY_SEARCH_CACHE) : null;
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

  const nativeScan = await scanNativeCacheDirectories();
  const nativeBytes = nativeScan.dirs.reduce((acc, d) => acc + (d.isProtectedInfo ? 0 : d.sizeBytes), 0);
  const nativeFiles = nativeScan.dirs.reduce((acc, d) => acc + (d.isProtectedInfo ? 0 : d.fileCount), 0);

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
  selectedNativePaths?: string[],
): Promise<CacheClearSummary> {
  const clearedCategories: string[] = [];
  let freedBytes = 0;
  const errors: string[] = [];
  const lockedPaths: string[] = [];
  let partialBlobCleanup = false;

  if (selection.feedCache) {
    try {
      const buckets = await withTimeout(getAllTagBuckets(), 3000, []);
      if (buckets.length > 0) freedBytes += await estimateItemsByteLengthYielding(buckets, 4);
      await withTimeout(clearReaderTagCache(), 4000, undefined);
      clearLegacyFeedPostsStorage();
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('steem-feed-cache-cleared'));
      clearedCategories.push('feedCache');
    } catch (e: unknown) {
      errors.push(`feedCache: ${formatCacheError(e)}`);
    }
  }

  if (selection.profileCache) {
    try {
      const profileEntries = await withTimeout(getAllProfileCacheEntries(), 3000, []);
      if (profileEntries.length > 0) freedBytes += await estimateItemsByteLengthYielding(profileEntries, 4);
      if (typeof localStorage !== 'undefined') {
        freedBytes += utf8ByteLength(localStorage.getItem(STORAGE_KEY_PROFILE_TARGET));
      }
      await withTimeout(useReaderProfileStore.getState().clearAllProfileCache(), 4000, undefined);
      useReaderStore.getState().setProfileTargetUser(null);
      clearedCategories.push('profileCache');
    } catch (e: unknown) {
      errors.push(`profileCache: ${formatCacheError(e)}`);
    }
  }

  if (selection.curationAndInbox) {
    try {
      if (typeof localStorage !== 'undefined') {
        freedBytes += utf8ByteLength(localStorage.getItem(STORAGE_KEY_CURATION_CACHE));
        freedBytes += utf8ByteLength(localStorage.getItem(STORAGE_KEY_HIDDEN_REPLIES));
      }
      clearCurationPostsCache();
      useReaderStore.getState().clearHiddenReplies();
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('steem-curation-cache-cleared'));
      clearedCategories.push('curationAndInbox');
    } catch (e: unknown) {
      errors.push(`curationAndInbox: ${formatCacheError(e)}`);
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
    } catch (e: unknown) {
      errors.push(`tempServiceData: ${formatCacheError(e)}`);
    }
  }

  if (selection.pinnedPosts) {
    try {
      if (typeof localStorage !== 'undefined') {
        freedBytes += utf8ByteLength(localStorage.getItem(STORAGE_KEY_PINNED_POSTS));
      }
      useReaderStore.getState().clearPinnedPosts();
      clearedCategories.push('pinnedPosts');
    } catch (e: unknown) {
      errors.push(`pinnedPosts: ${formatCacheError(e)}`);
    }
  }

  if (selection.imageBlobs) {
    try {
      useReaderStore.getState().setRevealedImages(new Set());
      const res = await withTimeout(
        clearImageCache({ onlySources: ['post_cache'], removeLinksToo: false }),
        6000,
        { removedBlobs: 0, removedRecords: 0, freedBytes: 0, partialCleanup: false, hasRemainingBlobs: false },
      );
      freedBytes += res.freedBytes;
      if (res.partialCleanup) partialBlobCleanup = true;
      clearedCategories.push('imageBlobs');
    } catch (e: unknown) {
      errors.push(`imageBlobs: ${formatCacheError(e)}`);
    }
  }

  if (selection.stockAndSw) {
    try {
      const res = await withTimeout(
        clearImageCache({ onlySources: ['stock'], removeLinksToo: false }),
        6000,
        { removedBlobs: 0, removedRecords: 0, freedBytes: 0, partialCleanup: false, hasRemainingBlobs: false },
      );
      freedBytes += res.freedBytes;
      if (res.partialCleanup) partialBlobCleanup = true;

      if (typeof localStorage !== 'undefined') {
        freedBytes += utf8ByteLength(localStorage.getItem(STORAGE_KEY_GALLERY_SEARCH_CACHE));
      }
      clearGallerySearchCache();
      if (typeof caches !== 'undefined') {
        try {
          const cacheKeys = await withTimeout(caches.keys(), 2500, []);
          const deletableKeys = cacheKeys.filter(
            (k) => !k.startsWith('steem-editor-pro-') && !k.startsWith('steem-editor-fonts-'),
          );
          await withTimeout(Promise.all(deletableKeys.map((k) => caches.delete(k))), 3000, []);
        } catch {
          // Ignore CacheStorage deletion error
        }
      }
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('steem-stock-cache-cleared'));
      clearedCategories.push('stockAndSw');
    } catch (e: unknown) {
      errors.push(`stockAndSw: ${formatCacheError(e)}`);
    }
  }

  if (selection.galleryReservedImages) {
    try {
      const res = await withTimeout(
        clearImageCache({
          onlySources: ['uploaded'],
          removeLinksToo: Boolean(selection.alsoRemoveGalleryLinks),
        }),
        6000,
        { removedBlobs: 0, removedRecords: 0, freedBytes: 0, partialCleanup: false, hasRemainingBlobs: false },
      );
      freedBytes += res.freedBytes;
      if (res.partialCleanup) partialBlobCleanup = true;

      if (selection.alsoRemoveGalleryLinks) {
        if (typeof localStorage !== 'undefined') {
          freedBytes += utf8ByteLength(localStorage.getItem(STORAGE_KEY_UPLOADED_IMAGES));
          freedBytes += utf8ByteLength(localStorage.getItem(STORAGE_KEY_SOURCE_LINKS));
        }
        clearEditorGalleryLinksStorage();
        if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('steem-gallery-links-cleared'));
      }
      clearedCategories.push('galleryReservedImages');
    } catch (e: unknown) {
      errors.push(`galleryReservedImages: ${formatCacheError(e)}`);
    }
  }

  if (selection.nativeAndLinux) {
    try {
      const nativeRes = await withTimeout<ClearNativeResult>(
        clearNativeLinuxDirectories(selectedNativePaths),
        12000,
        { removedPaths: [], freedBytes: 0, errors: ['Native cache cleanup timed out'], lockedPaths: [] },
      );
      freedBytes += nativeRes.freedBytes;
      if (nativeRes.errors.length > 0) errors.push(...nativeRes.errors);
      if (nativeRes.lockedPaths?.length) lockedPaths.push(...nativeRes.lockedPaths);
      clearedCategories.push('nativeAndLinux');
    } catch (e: unknown) {
      errors.push(`nativeAndLinux: ${formatCacheError(e)}`);
    }
  }

  await syncNeutralinoBackupNow();
  return { clearedCategories, freedBytes, errors, partialBlobCleanup, lockedPaths };
}
