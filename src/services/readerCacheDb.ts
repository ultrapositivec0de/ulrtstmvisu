import { SteemPost } from '../types';

const DB_NAME = 'steem_reader_feed_cache_v1';
const DB_VERSION = 1;
const STORE_NAME = 'tag_buckets';
const MAX_POSTS_PER_BUCKET = 250;

export interface ReaderTagCacheCursor {
  startAuthor: string;
  startPermlink: string;
  exhausted: boolean;
}

export interface ReaderTagCacheBucket {
  tag: string; // normalized key or '__all__'
  posts: SteemPost[];
  cursor: ReaderTagCacheCursor;
  daysLimit: number;
  fetchedAt: number;
}

const memoryFallbackStore = new Map<string, ReaderTagCacheBucket>();
let hasHydratedTagBuckets = false;
let activeGetAllBucketsPromise: Promise<ReaderTagCacheBucket[]> | null = null;

export function normalizeCacheTagKey(tag: string): string {
  const clean = (tag || '').trim().replace(/^[#@]+/, '').toLowerCase();
  return clean || '__all__';
}

export function hasTagCacheHydrated(): boolean {
  return hasHydratedTagBuckets;
}

export function clearLegacyFeedPostsStorage(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem('steem_cached_posts');
  } catch {
    // Ignore storage cleanup error
  }
}

export function getTagBucketsSnapshotMap(): Record<string, ReaderTagCacheBucket> {
  const map: Record<string, ReaderTagCacheBucket> = {};
  for (const [key, bucket] of memoryFallbackStore.entries()) {
    if (key && bucket) {
      map[key] = bucket;
    }
  }
  return map;
}

let activeReaderDb: IDBDatabase | null = null;
let openReaderDbPromise: Promise<IDBDatabase | null> | null = null;

function closeCacheDb(): void {
  if (activeReaderDb) {
    try {
      activeReaderDb.close();
    } catch {
      // ignore close errors
    }
    activeReaderDb = null;
  }
  openReaderDbPromise = null;
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (activeReaderDb) {
    return Promise.resolve(activeReaderDb);
  }
  if (openReaderDbPromise) {
    return openReaderDbPromise;
  }

  openReaderDbPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!db) openReaderDbPromise = null;
      resolve(db);
    };
    const timer = setTimeout(() => finish(null), 3000);

    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'tag' });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        activeReaderDb = db;
        db.onversionchange = () => closeCacheDb();
        db.onclose = () => {
          if (activeReaderDb === db) {
            activeReaderDb = null;
            openReaderDbPromise = null;
          }
        };
        finish(db);
      };
      request.onerror = () => finish(null);
      request.onblocked = () => finish(null);
    } catch {
      finish(null);
    }
  });

  return openReaderDbPromise;
}

export async function getTagBucket(tag: string): Promise<ReaderTagCacheBucket | null> {
  const key = normalizeCacheTagKey(tag);
  const memHit = memoryFallbackStore.get(key);
  const db = await openCacheDb();
  if (!db) return memHit || null;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: ReaderTagCacheBucket | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => finish(memHit || null), 3000);

    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const res = req.result as ReaderTagCacheBucket | undefined;
        if (res) {
          memoryFallbackStore.set(key, res);
          finish(res);
        } else {
          finish(memHit || null);
        }
      };
      req.onerror = () => finish(memHit || null);
      tx.onabort = () => finish(memHit || null);
    } catch {
      finish(memHit || null);
    }
  });
}

export async function getAllTagBuckets(): Promise<ReaderTagCacheBucket[]> {
  if (activeGetAllBucketsPromise) {
    return activeGetAllBucketsPromise;
  }

  activeGetAllBucketsPromise = (async () => {
    const db = await openCacheDb();
    if (!db) {
      hasHydratedTagBuckets = true;
      return Array.from(memoryFallbackStore.values());
    }

    return new Promise<ReaderTagCacheBucket[]>((resolve) => {
      let settled = false;
      const finish = (val: ReaderTagCacheBucket[]) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        hasHydratedTagBuckets = true;
        resolve(val);
      };
      const timer = setTimeout(() => finish(Array.from(memoryFallbackStore.values())), 3500);

      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const list = Array.isArray(req.result) ? (req.result as ReaderTagCacheBucket[]) : [];
          for (const item of list) {
            if (item && item.tag) {
              memoryFallbackStore.set(item.tag, item);
            }
          }
          finish(list);
        };
        req.onerror = () => finish(Array.from(memoryFallbackStore.values()));
        tx.onabort = () => finish(Array.from(memoryFallbackStore.values()));
      } catch {
        finish(Array.from(memoryFallbackStore.values()));
      }
    });
  })().finally(() => {
    activeGetAllBucketsPromise = null;
  });

  return activeGetAllBucketsPromise;
}

export function preloadReaderTagCache(): Promise<ReaderTagCacheBucket[]> {
  return getAllTagBuckets();
}

export async function saveTagBucket(bucket: ReaderTagCacheBucket): Promise<void> {
  const key = normalizeCacheTagKey(bucket.tag);
  const normalizedBucket: ReaderTagCacheBucket = {
    ...bucket,
    tag: key,
    posts: bucket.posts.slice(0, MAX_POSTS_PER_BUCKET),
  };

  memoryFallbackStore.set(key, normalizedBucket);
  const db = await openCacheDb();
  if (!db) return;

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
      const store = tx.objectStore(STORE_NAME);
      store.put(normalizedBucket);
      tx.oncomplete = finish;
      tx.onerror = finish;
      tx.onabort = finish;
    } catch {
      finish();
    }
  });
}

export async function deleteTagBucket(tag: string): Promise<void> {
  const key = normalizeCacheTagKey(tag);
  memoryFallbackStore.delete(key);
  const db = await openCacheDb();
  if (!db) return;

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
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
      tx.oncomplete = finish;
      tx.onerror = finish;
      tx.onabort = finish;
    } catch {
      finish();
    }
  });
}

export async function clearReaderTagCache(): Promise<void> {
  memoryFallbackStore.clear();
  const db = await openCacheDb();
  if (!db) return;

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
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      tx.oncomplete = finish;
      tx.onerror = finish;
      tx.onabort = finish;
    } catch {
      finish();
    }
  });
}
