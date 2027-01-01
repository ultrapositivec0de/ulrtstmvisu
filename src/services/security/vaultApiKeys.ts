import { get, set, del } from 'idb-keyval';
import { POSTING_VAULT_STORAGE_KEYS, type EncryptedPayload } from './vaultCrypto';

export interface VaultCipherAdapter {
  isLocked: () => boolean;
  encryptData: (data: string) => Promise<EncryptedPayload>;
  decryptData: (ciphertextBase64: string, ivBase64: string) => Promise<string>;
}

const API_KEYS_KEY = POSTING_VAULT_STORAGE_KEYS.apiKeys;
const LEGACY_PEXELS_KEY = POSTING_VAULT_STORAGE_KEYS.legacyPexels;

export async function saveVaultApiKey(
  adapter: VaultCipherAdapter,
  serviceName: string,
  key: string,
): Promise<void> {
  if (adapter.isLocked()) {
    throw new Error('Vault is locked. Unlock to save API key.');
  }
  const encrypted = await adapter.encryptData(key);
  const keys = (await get<Record<string, EncryptedPayload>>(API_KEYS_KEY)) || {};
  keys[serviceName] = encrypted;
  await set(API_KEYS_KEY, keys);
}

export async function getVaultApiKey(
  adapter: VaultCipherAdapter,
  serviceName: string,
): Promise<string | null> {
  if (adapter.isLocked()) return null;
  const keys = await get<Record<string, EncryptedPayload>>(API_KEYS_KEY);
  const entry = keys?.[serviceName];
  if (!entry) return null;
  try {
    return await adapter.decryptData(entry.ciphertext, entry.iv);
  } catch {
    return null;
  }
}

export async function deleteVaultApiKey(serviceName: string): Promise<void> {
  const keys = await get<Record<string, EncryptedPayload>>(API_KEYS_KEY);
  if (!keys) return;
  delete keys[serviceName];
  await set(API_KEYS_KEY, keys);
}

export async function clearAllVaultApiKeys(): Promise<void> {
  await del(API_KEYS_KEY);
  await del(LEGACY_PEXELS_KEY);
}

export async function saveLegacyPexelsKey(
  adapter: VaultCipherAdapter,
  key: string,
): Promise<void> {
  if (adapter.isLocked()) {
    throw new Error('Vault is locked. Unlock to save API key.');
  }
  const encrypted = await adapter.encryptData(key);
  await set(LEGACY_PEXELS_KEY, encrypted);
}

export async function getLegacyPexelsKey(
  adapter: VaultCipherAdapter,
): Promise<string | null> {
  if (adapter.isLocked()) return null;
  const data = await get<EncryptedPayload>(LEGACY_PEXELS_KEY);
  if (!data) return null;
  try {
    return await adapter.decryptData(data.ciphertext, data.iv);
  } catch {
    return null;
  }
}

export async function deleteLegacyPexelsKey(): Promise<void> {
  await del(LEGACY_PEXELS_KEY);
}
