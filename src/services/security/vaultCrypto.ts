// Posting Vault cryptographic primitives & IndexedDB keys.
// Strictly separated from Active/Owner financial vault (activeVaultService.ts):
// zero shared key derivation material, zero shared storage containers.

export const POSTING_VAULT_STORAGE_KEYS = {
  accounts: 'steem_vault_accounts_v3',
  wrappedMk: 'steem_vault_wrapped_mk_v3',
  apiKeys: 'steem_vault_api_keys_v3',
  legacyPexels: '_px_meta_v1',
} as const;

const POSTING_APP_SECRET = 'steem-editor-pro-v1-static-salt-2024';
const PBKDF2_ITERATIONS = 600000;
const VERIFY_MARKER_TEXT = 'VALID';

export interface WrappedMasterKey {
  wrappedKey: string; // Base64
  salt: string;       // Base64
  iv: string;         // Base64
  marker: string;     // Base64 (Encrypted "VALID" string to verify PIN)
}

export interface VaultAccount {
  username: string;
  ciphertext: string; // Encrypted with Master Key
  iv: string;         // IV for Master Key encryption
}

export interface EncryptedPayload {
  ciphertext: string;
  iv: string;
}

export function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function generateMasterKey(): Promise<CryptoKey> {
  return window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  );
}

export async function derivePostingWrappingKey(
  pin: string,
  salt: Uint8Array,
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const pinMaterial = encoder.encode(pin + POSTING_APP_SECRET);

  const baseKey = await window.crypto.subtle.importKey(
    'raw',
    pinMaterial,
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function wrapMasterKeyWithPin(
  masterKey: CryptoKey,
  pin: string,
): Promise<WrappedMasterKey> {
  const rawMK = await window.crypto.subtle.exportKey('raw', masterKey);
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const wrappingKey = await derivePostingWrappingKey(pin, salt);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));

  const wrappedMKBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    wrappingKey,
    rawMK,
  );
  const markerBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    wrappingKey,
    new TextEncoder().encode(VERIFY_MARKER_TEXT),
  );

  return {
    wrappedKey: bufferToBase64(wrappedMKBuffer),
    salt: bufferToBase64(salt.buffer as ArrayBuffer),
    iv: bufferToBase64(iv.buffer as ArrayBuffer),
    marker: bufferToBase64(markerBuffer),
  };
}

export async function unwrapMasterKeyWithPin(
  data: WrappedMasterKey,
  pin: string,
): Promise<CryptoKey> {
  const salt = base64ToBuffer(data.salt);
  const iv = base64ToBuffer(data.iv) as BufferSource;
  const wrappedKey = base64ToBuffer(data.wrappedKey) as BufferSource;
  const marker = base64ToBuffer(data.marker) as BufferSource;

  const wrappingKey = await derivePostingWrappingKey(pin, salt);

  try {
    const decryptedMarker = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      wrappingKey,
      marker,
    );
    const markerText = new TextDecoder().decode(decryptedMarker);
    if (markerText !== VERIFY_MARKER_TEXT) {
      throw new Error('Invalid PIN');
    }
  } catch (e) {
    throw new Error('Incorrect PIN', { cause: e });
  }

  const rawMK = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    wrappingKey,
    wrappedKey,
  );

  return window.crypto.subtle.importKey(
    'raw',
    rawMK,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptWithMasterKey(
  masterKey: CryptoKey,
  plaintext: string,
): Promise<EncryptedPayload> {
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    masterKey,
    new TextEncoder().encode(plaintext),
  );

  return {
    ciphertext: bufferToBase64(encrypted),
    iv: bufferToBase64(iv.buffer as ArrayBuffer),
  };
}

export async function decryptWithMasterKey(
  masterKey: CryptoKey,
  ciphertextBase64: string,
  ivBase64: string,
): Promise<string> {
  const decrypted = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBuffer(ivBase64) as BufferSource },
    masterKey,
    base64ToBuffer(ciphertextBase64) as BufferSource,
  );

  return new TextDecoder().decode(decrypted);
}
