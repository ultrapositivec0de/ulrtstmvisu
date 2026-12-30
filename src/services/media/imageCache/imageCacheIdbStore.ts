import type { CachedImageRecord } from './imageCacheUrlUtils';

const DB_NAME = 'steem_image_cache_v1';
const DB_VERSION = 1;
const STORE_NAME = 'images';

export const memoryFallbackRecords = new Map<string, CachedImageRecord>();

let activeDbInstance: IDBDatabase | null = null;
let openDbPromise: Promise<IDBDatabase | null> | null = null;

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

export function openImageCacheDb(): Promise<IDBDatabase | null> {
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
      if (!db) openDbPromise = null;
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

export function deleteImageCacheDatabase(): Promise<boolean> {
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

export async function idbGetRecord(canonicalUrl: string): Promise<CachedImageRecord | null> {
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
      const req = tx.objectStore(STORE_NAME).get(canonicalUrl);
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

export async function idbGetAllRecords(): Promise<CachedImageRecord[]> {
  const db = await openImageCacheDb();
  const fallback = () =>
    Array.from(memoryFallbackRecords.values()).sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  if (!db) return fallback();

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: CachedImageRecord[]) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(() => finish(fallback()), 3500);

    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? (req.result as CachedImageRecord[]) : [];
        list.forEach((item) => {
          if (item?.canonicalUrl) memoryFallbackRecords.set(item.canonicalUrl, item);
        });
        list.sort((a, b) => (b.lastUsedAt || b.createdAt || 0) - (a.lastUsedAt || a.createdAt || 0));
        finish(list);
      };
      req.onerror = () => finish(fallback());
      tx.onabort = () => finish(fallback());
    } catch {
      finish(fallback());
    }
  });
}

export async function idbPutRecord(record: CachedImageRecord, deleteLegacyKey?: string | null): Promise<void> {
  const db = await openImageCacheDb();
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
      store.put(record);
      if (deleteLegacyKey) {
        store.delete(deleteLegacyKey);
      }
      tx.oncomplete = finish;
      tx.onerror = finish;
      tx.onabort = finish;
    } catch {
      finish();
    }
  });
}

export async function idbDeleteRecord(canonicalUrl: string): Promise<void> {
  const db = await openImageCacheDb();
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
      tx.objectStore(STORE_NAME).delete(canonicalUrl);
      tx.oncomplete = finish;
      tx.onerror = finish;
      tx.onabort = finish;
    } catch {
      finish();
    }
  });
}

export async function idbReplaceAllRecords(recordsToKeep: CachedImageRecord[], dbClearedPhysically: boolean): Promise<void> {
  if (dbClearedPhysically && recordsToKeep.length === 0) return;

  const db = await openImageCacheDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, dbClearedPhysically ? 3000 : 3500);
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      if (!dbClearedPhysically) {
        store.clear();
      }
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
