import type { ProfileUserCacheEntry } from '../store/readerProfileStore';

const DB_NAME = 'steem_reader_profile_cache_v1';
const DB_VERSION = 1;
const STORE_NAME = 'profile_entries';

export interface StoredProfileCacheEntry {
  username: string;
  entry: ProfileUserCacheEntry;
  updatedAt: number;
}

const memoryFallbackStore = new Map<string, StoredProfileCacheEntry>();

let activeProfileDb: IDBDatabase | null = null;
let openProfileDbPromise: Promise<IDBDatabase | null> | null = null;

function cleanKey(username: string): string {
  return (username || '').trim().replace(/^@+/, '').toLowerCase();
}

function closeProfileCacheDb(): void {
  if (activeProfileDb) {
    try {
      activeProfileDb.close();
    } catch {
      // ignore close errors
    }
    activeProfileDb = null;
  }
  openProfileDbPromise = null;
}

function openProfileCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (activeProfileDb) {
    return Promise.resolve(activeProfileDb);
  }
  if (openProfileDbPromise) {
    return openProfileDbPromise;
  }

  openProfileDbPromise = new Promise((resolve) => {
    let settled = false;
    const finish = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!db) openProfileDbPromise = null;
      resolve(db);
    };
    const timer = setTimeout(() => finish(null), 3000);

    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'username' });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        activeProfileDb = db;
        db.onversionchange = () => closeProfileCacheDb();
        db.onclose = () => {
          if (activeProfileDb === db) {
            activeProfileDb = null;
            openProfileDbPromise = null;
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

  return openProfileDbPromise;
}

export async function getProfileCacheEntry(username: string): Promise<StoredProfileCacheEntry | null> {
  const key = cleanKey(username);
  if (!key) return null;
  const memHit = memoryFallbackStore.get(key);
  const db = await openProfileCacheDb();
  if (!db) return memHit || null;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: StoredProfileCacheEntry | null) => {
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
        const res = req.result as StoredProfileCacheEntry | undefined;
        if (res && res.username) {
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

export async function getAllProfileCacheEntries(): Promise<StoredProfileCacheEntry[]> {
  const db = await openProfileCacheDb();
  if (!db) {
    return Array.from(memoryFallbackStore.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val: StoredProfileCacheEntry[]) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(val);
    };
    const timer = setTimeout(
      () => finish(Array.from(memoryFallbackStore.values()).sort((a, b) => b.updatedAt - a.updatedAt)),
      3500,
    );

    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? (req.result as StoredProfileCacheEntry[]) : [];
        const valid = list
          .filter((item) => Boolean(item && item.username && item.entry))
          .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        for (const item of valid) {
          memoryFallbackStore.set(item.username, item);
        }
        finish(valid);
      };
      req.onerror = () =>
        finish(Array.from(memoryFallbackStore.values()).sort((a, b) => b.updatedAt - a.updatedAt));
      tx.onabort = () =>
        finish(Array.from(memoryFallbackStore.values()).sort((a, b) => b.updatedAt - a.updatedAt));
    } catch {
      finish(Array.from(memoryFallbackStore.values()).sort((a, b) => b.updatedAt - a.updatedAt));
    }
  });
}

export async function saveProfileCacheEntry(
  username: string,
  entry: ProfileUserCacheEntry,
): Promise<void> {
  const key = cleanKey(username);
  if (!key) return;

  const record: StoredProfileCacheEntry = {
    username: key,
    entry,
    updatedAt: Date.now(),
  };

  memoryFallbackStore.set(key, record);
  const db = await openProfileCacheDb();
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
      tx.oncomplete = finish;
      tx.onerror = finish;
      tx.onabort = finish;
    } catch {
      finish();
    }
  });
}

export async function deleteProfileCacheEntry(username: string): Promise<void> {
  const key = cleanKey(username);
  if (!key) return;
  memoryFallbackStore.delete(key);
  const db = await openProfileCacheDb();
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

export async function clearProfileCacheDb(): Promise<void> {
  memoryFallbackStore.clear();
  const db = await openProfileCacheDb();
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
