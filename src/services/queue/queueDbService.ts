import { QueueItem } from '../../types';
import { transliterateUkrainian } from '../../utils/ukrainianTranslit';

const DB_NAME = 'steem_publish_queue_v2';
const DB_VERSION = 1;
const STORE_NAME = 'queue_items';
const LEGACY_STORAGE_KEY = 'steem_queue_v2';
const LEGACY_MIGRATED_KEY = 'steem_queue_v2_idb_migrated';

let activeDbPromise: Promise<IDBDatabase | null> | null = null;
const memoryFallback = new Map<string, QueueItem>();

export function buildQueuePermlink(title: string, customPermlink?: string | null): string {
  const custom = (customPermlink || '').trim();
  if (custom) return custom;
  const transliterated = transliterateUkrainian((title || '').trim()).toLowerCase();
  return (
    transliterated
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '')
      .substring(0, 150) || `post-${Math.random().toString(36).substring(2, 7)}`
  );
}

export function parseScheduledTimestamp(scheduledTime?: string | null, scheduledAt?: number | null): number | null {
  if (typeof scheduledAt === 'number' && Number.isFinite(scheduledAt) && scheduledAt > 0) {
    return scheduledAt;
  }
  const raw = (scheduledTime || '').trim();
  if (!raw) return null;
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export function normalizeQueueItem(raw: Partial<QueueItem> & { id: string }): QueueItem {
  const now = Date.now();
  const authType = raw.authType === 'KEYCHAIN' ? 'KEYCHAIN' : 'VAULT';
  const account =
    (raw.account || '').trim() ||
    (authType === 'VAULT' ? raw.selectedVaultUser || '' : raw.username || '');
  const scheduledAt = parseScheduledTimestamp(raw.scheduledTime, raw.scheduledAt);
  const status =
    raw.status === 'error'
      ? 'failed'
      : raw.status === 'publishing'
        ? 'pending' // recover stuck publishing items on startup
        : raw.status || 'pending';

  return {
    id: String(raw.id),
    account,
    title: raw.title || '',
    body: raw.body || '',
    tags: raw.tags || '',
    permlink: buildQueuePermlink(raw.title || '', raw.editingPermlink || raw.permlink),
    beneficiaries: Array.isArray(raw.beneficiaries) ? raw.beneficiaries : [],
    rewardType: raw.rewardType === 'SP' || raw.rewardType === '0' ? raw.rewardType : '50',
    authType,
    username: raw.username || '',
    selectedVaultUser: raw.selectedVaultUser || '',
    scheduledAt,
    scheduledTime: raw.scheduledTime || (scheduledAt ? new Date(scheduledAt).toISOString() : ''),
    scheduleReason: raw.scheduleReason === 'rc_recovery' ? 'rc_recovery' : 'manual',
    status,
    retryCount: typeof raw.retryCount === 'number' && raw.retryCount >= 0 ? raw.retryCount : 0,
    lastError: raw.lastError || raw.error || undefined,
    error: raw.lastError || raw.error || undefined,
    editingPermlink: raw.editingPermlink ?? null,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : now,
  };
}

function openQueueDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (activeDbPromise) {
    return activeDbPromise;
  }

  activeDbPromise = new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('status', 'status', { unique: false });
          store.createIndex('scheduledAt', 'scheduledAt', { unique: false });
        }
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          activeDbPromise = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        activeDbPromise = null;
        resolve(null);
      };
    } catch {
      activeDbPromise = null;
      resolve(null);
    }
  });

  return activeDbPromise;
}

function sortQueueItems(items: QueueItem[]): QueueItem[] {
  return [...items].sort((a, b) => {
    const aDone = a.status === 'published' ? 1 : 0;
    const bDone = b.status === 'published' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    const aTime = a.scheduledAt ?? a.createdAt ?? 0;
    const bTime = b.scheduledAt ?? b.createdAt ?? 0;
    return aTime - bTime;
  });
}

export async function getAllQueueItems(): Promise<QueueItem[]> {
  const db = await openQueueDb();
  if (!db) {
    return sortQueueItems(Array.from(memoryFallback.values()));
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result)
          ? req.result.map((row) => normalizeQueueItem(row))
          : [];
        resolve(sortQueueItems(items));
      };
      req.onerror = () => {
        resolve(sortQueueItems(Array.from(memoryFallback.values())));
      };
    } catch {
      resolve(sortQueueItems(Array.from(memoryFallback.values())));
    }
  });
}

export async function putQueueItem(item: QueueItem): Promise<void> {
  const normalized = normalizeQueueItem({ ...item, updatedAt: Date.now() });
  memoryFallback.set(normalized.id, normalized);

  const db = await openQueueDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(normalized);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function saveAllQueueItems(items: QueueItem[]): Promise<void> {
  memoryFallback.clear();
  const normalizedList = items.map((item) => normalizeQueueItem(item));
  normalizedList.forEach((item) => memoryFallback.set(item.id, item));

  const db = await openQueueDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      normalizedList.forEach((item) => store.put(item));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteQueueItemFromDb(id: string): Promise<void> {
  memoryFallback.delete(id);

  const db = await openQueueDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadAndMigrateQueueItems(): Promise<QueueItem[]> {
  const existing = await getAllQueueItems();

  if (typeof localStorage !== 'undefined') {
    const alreadyMigrated = localStorage.getItem(LEGACY_MIGRATED_KEY) === 'true';
    const rawLegacy = localStorage.getItem(LEGACY_STORAGE_KEY);

    if (!alreadyMigrated && rawLegacy) {
      try {
        const parsed = JSON.parse(rawLegacy);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const existingIds = new Set(existing.map((i) => i.id));
          const migratedItems = parsed
            .filter((item: any) => item && item.id)
            .map((item: any) => normalizeQueueItem(item))
            .filter((item: QueueItem) => !existingIds.has(item.id));

          if (migratedItems.length > 0) {
            const combined = sortQueueItems([...existing, ...migratedItems]);
            await saveAllQueueItems(combined);
            localStorage.setItem(LEGACY_MIGRATED_KEY, 'true');
            localStorage.removeItem(LEGACY_STORAGE_KEY);
            return combined;
          }
        }
        localStorage.setItem(LEGACY_MIGRATED_KEY, 'true');
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        // ignore corrupted legacy queue
      }
    } else if (!alreadyMigrated) {
      localStorage.setItem(LEGACY_MIGRATED_KEY, 'true');
    }
  }

  return existing;
}
