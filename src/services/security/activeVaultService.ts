import * as dsteem from '@blazeapps/dsteem';
import { createStore, del, entries, get, set, type UseStore } from 'idb-keyval';
import { broadcastWithFallback, callWithFallback } from '../../lib/steem';

export const ACTIVE_VAULT_DB_NAME = 'steem_private_active_vault_v1';
export const ACTIVE_VAULT_STORE_NAME = 'active_accounts';
export const ACTIVE_VAULT_DISCLAIMER_KEY = 'steem_hidden_wallet_disclaimer_v1';
export const ACTIVE_VAULT_KEYCHAIN_CONSENT_KEY = 'steem_wallet_keychain_consent_v1';
export const ACTIVE_VAULT_SYSTEM_GATE_KEY = 'steem_private_vault_system_gate_v1';
export const ACTIVE_VAULT_KDF_ITERATIONS = 600_000;
export const ACTIVE_VAULT_AUTO_LOCK_MS = 180_000; // 3 minutes

export interface ActiveAccountRecord {
  username: string;
  salt: string; // base64 (16 bytes)
  iv: string; // base64 (12 bytes)
  ciphertext: string; // base64 AES-GCM(utf8(activeWif))
  kdfIterations: number;
  addedAt: number;
  updatedAt: number;
}

export interface ActiveAccountSummary {
  username: string;
  isUnlocked: boolean;
  addedAt: number;
  updatedAt: number;
  unlockedAt: number | null;
}

interface UnlockedActiveSession {
  privateKey: dsteem.PrivateKey;
  publicKey: string;
  unlockedAt: number;
  timer: ReturnType<typeof setTimeout> | null;
}

export type WifRoleCheckResult =
  | { valid: true; publicKey: string; accountName: string }
  | { valid: false; reason: 'invalid_wif' | 'account_not_found' | 'is_posting_key' | 'is_owner_key' | 'is_memo_key' | 'mismatch' | 'rpc_error'; message?: string };

const memoryFallbackMap = new Map<string, ActiveAccountRecord>();
let idbStoreInstance: UseStore | null = null;

function getCrypto(): Crypto {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (!c?.subtle || !c.getRandomValues) {
    throw new Error('Web Crypto API is unavailable in this environment');
  }
  return c;
}

function getIdbStore(): UseStore | null {
  if (typeof indexedDB === 'undefined') {
    return null;
  }
  if (!idbStoreInstance) {
    idbStoreInstance = createStore(ACTIVE_VAULT_DB_NAME, ACTIVE_VAULT_STORE_NAME);
  }
  return idbStoreInstance;
}

async function storeGet(username: string): Promise<ActiveAccountRecord | undefined> {
  const store = getIdbStore();
  if (!store) return memoryFallbackMap.get(username);
  return get<ActiveAccountRecord>(username, store);
}

async function storeSet(username: string, record: ActiveAccountRecord): Promise<void> {
  const store = getIdbStore();
  if (!store) {
    memoryFallbackMap.set(username, record);
    return;
  }
  await set(username, record, store);
}

async function storeDel(username: string): Promise<void> {
  const store = getIdbStore();
  if (!store) {
    memoryFallbackMap.delete(username);
    return;
  }
  await del(username, store);
}

async function storeAll(): Promise<ActiveAccountRecord[]> {
  const store = getIdbStore();
  if (!store) {
    return Array.from(memoryFallbackMap.values()).sort((a, b) => a.addedAt - b.addedAt);
  }
  const allEntries = await entries<string, ActiveAccountRecord>(store);
  return allEntries
    .map(([, rec]) => rec)
    .filter((rec): rec is ActiveAccountRecord => Boolean(rec && rec.username && rec.ciphertext))
    .sort((a, b) => a.addedAt - b.addedAt);
}

function cleanUser(username: string): string {
  return (username || '').trim().replace(/^@+/, '').toLowerCase();
}

function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < arr.length; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function derivePerAccountAesKey(
  accountPin: string,
  salt: Uint8Array,
  iterations = ACTIVE_VAULT_KDF_ITERATIONS,
): Promise<CryptoKey> {
  const cryptoApi = getCrypto();
  const pinBytes = new TextEncoder().encode(accountPin);
  const baseKey = await cryptoApi.subtle.importKey('raw', pinBytes, 'PBKDF2', false, ['deriveKey']);
  return cryptoApi.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function deriveSystemGateBits(
  passcode: string,
  salt: Uint8Array,
  iterations = ACTIVE_VAULT_KDF_ITERATIONS,
): Promise<Uint8Array> {
  const cryptoApi = getCrypto();
  const baseKey = await cryptoApi.subtle.importKey(
    'raw',
    new TextEncoder().encode(passcode),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await cryptoApi.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    256,
  );
  return new Uint8Array(bits);
}

function getBuildSystemGateVerifier(): string {
  try {
    const metaEnv = (import.meta as any)?.env;
    const raw = metaEnv?.VITE_WALLET_SYSTEM_GATE_HASH;
    return typeof raw === 'string' ? raw.trim() : '';
  } catch {
    return '';
  }
}

const unlockedSessions = new Map<string, UnlockedActiveSession>();
const statusListeners = new Set<() => void>();
let systemGateUnlockedInMemory = false;
let systemGateTimer: ReturnType<typeof setTimeout> | null = null;

function emitStatusChange(): void {
  statusListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore subscriber errors
    }
  });
}

function scheduleAutoLock(username: string, timeoutMs = ACTIVE_VAULT_AUTO_LOCK_MS): void {
  const session = unlockedSessions.get(username);
  if (!session) return;
  if (session.timer) clearTimeout(session.timer);
  session.timer = setTimeout(() => {
    ActiveVaultService.lockActiveAccount(username);
  }, timeoutMs);
}

function scheduleSystemGateAutoLock(timeoutMs = ACTIVE_VAULT_AUTO_LOCK_MS): void {
  if (systemGateTimer) clearTimeout(systemGateTimer);
  systemGateTimer = setTimeout(() => {
    ActiveVaultService.lockSystemGate();
  }, timeoutMs);
}

export class ActiveVaultService {
  static subscribe(listener: () => void): () => void {
    statusListeners.add(listener);
    return () => {
      statusListeners.delete(listener);
    };
  }

  static hasAcceptedKeychainConsent(): boolean {
    if (typeof localStorage === 'undefined') return false;
    try {
      return localStorage.getItem(ACTIVE_VAULT_KEYCHAIN_CONSENT_KEY) === 'accepted';
    } catch {
      return false;
    }
  }

  static setAcceptedKeychainConsent(accepted: boolean): void {
    if (typeof localStorage === 'undefined') return;
    try {
      if (accepted) {
        localStorage.setItem(ACTIVE_VAULT_KEYCHAIN_CONSENT_KEY, 'accepted');
      } else {
        localStorage.removeItem(ACTIVE_VAULT_KEYCHAIN_CONSENT_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }

  static hasBuildSystemGateHash(): boolean {
    return Boolean(getBuildSystemGateVerifier());
  }

  static getActiveSystemGateVerifier(): string {
    const buildVerifier = getBuildSystemGateVerifier();
    if (buildVerifier) return buildVerifier;
    if (typeof localStorage === 'undefined') return '';
    try {
      return (localStorage.getItem(ACTIVE_VAULT_SYSTEM_GATE_KEY) || '').trim();
    } catch {
      return '';
    }
  }

  static isSystemGateConfigured(): boolean {
    return Boolean(this.getActiveSystemGateVerifier());
  }

  static isSystemGateUnlocked(): boolean {
    return systemGateUnlockedInMemory;
  }

  static async createSystemGateVerifier(passcode: string): Promise<string> {
    const trimmed = (passcode || '').trim();
    if (trimmed.length < 6) {
      throw new Error('SYSTEM_PASSCODE_TOO_SHORT');
    }
    const cryptoApi = getCrypto();
    const salt = cryptoApi.getRandomValues(new Uint8Array(16));
    const digest = await deriveSystemGateBits(trimmed, salt, ACTIVE_VAULT_KDF_ITERATIONS);
    return `pbkdf2$${ACTIVE_VAULT_KDF_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(digest)}`;
  }

  static async verifySystemGateVerifier(passcode: string, verifierStr: string): Promise<boolean> {
    const parts = (verifierStr || '').trim().split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
    const iterations = Number(parts[1]);
    if (!Number.isFinite(iterations) || iterations < 10_000) return false;
    const salt = hexToBytes(parts[2]);
    const expected = hexToBytes(parts[3]);
    if (!salt || !expected) return false;

    const derived = await deriveSystemGateBits((passcode || '').trim(), salt, iterations);
    return constantTimeEqual(derived, expected);
  }

  static async configureLocalSystemGatePasscode(
    passcode: string,
    timeoutMs = ACTIVE_VAULT_AUTO_LOCK_MS,
  ): Promise<void> {
    if (this.hasBuildSystemGateHash()) {
      throw new Error('SYSTEM_GATE_MANAGED_BY_BUILD');
    }
    if (this.getActiveSystemGateVerifier()) {
      throw new Error('SYSTEM_GATE_ALREADY_CONFIGURED');
    }
    const verifier = await this.createSystemGateVerifier(passcode);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACTIVE_VAULT_SYSTEM_GATE_KEY, verifier);
    }
    systemGateUnlockedInMemory = true;
    scheduleSystemGateAutoLock(timeoutMs);
    emitStatusChange();
  }

  static unlockLocalTestSession(timeoutMs = ACTIVE_VAULT_AUTO_LOCK_MS): void {
    if (this.hasBuildSystemGateHash()) {
      throw new Error('SYSTEM_GATE_MANAGED_BY_BUILD');
    }
    if (this.getActiveSystemGateVerifier()) {
      throw new Error('SYSTEM_GATE_ALREADY_CONFIGURED');
    }
    systemGateUnlockedInMemory = true;
    scheduleSystemGateAutoLock(timeoutMs);
    emitStatusChange();
  }

  static async unlockSystemGate(
    passcode: string,
    timeoutMs = ACTIVE_VAULT_AUTO_LOCK_MS,
  ): Promise<boolean> {
    const verifier = this.getActiveSystemGateVerifier();
    if (!verifier) return false;
    const ok = await this.verifySystemGateVerifier(passcode, verifier);
    if (!ok) return false;
    systemGateUnlockedInMemory = true;
    scheduleSystemGateAutoLock(timeoutMs);
    emitStatusChange();
    return true;
  }

  static touchSystemGate(timeoutMs = ACTIVE_VAULT_AUTO_LOCK_MS): void {
    if (!systemGateUnlockedInMemory) return;
    scheduleSystemGateAutoLock(timeoutMs);
  }

  static lockSystemGate(silent = false): void {
    if (systemGateTimer) {
      clearTimeout(systemGateTimer);
      systemGateTimer = null;
    }
    const wasUnlocked = systemGateUnlockedInMemory;
    systemGateUnlockedInMemory = false;
    this.lockAllActiveAccounts();
    if (wasUnlocked && !silent) {
      emitStatusChange();
    }
  }

  static resetLocalSystemGate(): void {
    if (this.hasBuildSystemGateHash()) {
      throw new Error('SYSTEM_GATE_MANAGED_BY_BUILD');
    }
    if (!this.isSystemGateUnlocked()) {
      throw new Error('SYSTEM_GATE_LOCKED');
    }
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(ACTIVE_VAULT_SYSTEM_GATE_KEY);
    }
    this.lockSystemGate();
  }

  static hasAcceptedDisclaimer(): boolean {
    if (typeof localStorage === 'undefined') return false;
    try {
      return localStorage.getItem(ACTIVE_VAULT_DISCLAIMER_KEY) === 'accepted';
    } catch {
      return false;
    }
  }

  static setAcceptedDisclaimer(accepted: boolean): void {
    if (typeof localStorage === 'undefined') return;
    try {
      if (accepted) {
        localStorage.setItem(ACTIVE_VAULT_DISCLAIMER_KEY, 'accepted');
      } else {
        localStorage.removeItem(ACTIVE_VAULT_DISCLAIMER_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }

  static async verifyActiveWifOnChain(username: string, activeWif: string): Promise<WifRoleCheckResult> {
    const clean = cleanUser(username);
    if (!clean) return { valid: false, reason: 'account_not_found' };

    let derivedPub: string;
    try {
      const priv = dsteem.PrivateKey.fromString(activeWif.trim());
      derivedPub = priv.createPublic().toString();
    } catch {
      return { valid: false, reason: 'invalid_wif' };
    }

    try {
      const accounts = await callWithFallback('condenser_api.get_accounts', [[clean]], 15000, {
        preferActiveNode: true,
      });
      const acc = Array.isArray(accounts) ? accounts[0] : null;
      if (!acc || !acc.name) {
        return { valid: false, reason: 'account_not_found' };
      }

      const activeKeys: string[] = Array.isArray(acc.active?.key_auths)
        ? acc.active.key_auths.map((pair: [string, number]) => String(pair[0]))
        : [];
      if (activeKeys.includes(derivedPub)) {
        return { valid: true, publicKey: derivedPub, accountName: cleanUser(acc.name) };
      }

      const postingKeys: string[] = Array.isArray(acc.posting?.key_auths)
        ? acc.posting.key_auths.map((pair: [string, number]) => String(pair[0]))
        : [];
      if (postingKeys.includes(derivedPub)) {
        return { valid: false, reason: 'is_posting_key' };
      }

      const ownerKeys: string[] = Array.isArray(acc.owner?.key_auths)
        ? acc.owner.key_auths.map((pair: [string, number]) => String(pair[0]))
        : [];
      if (ownerKeys.includes(derivedPub)) {
        return { valid: false, reason: 'is_owner_key' };
      }

      if (acc.memo_key && String(acc.memo_key) === derivedPub) {
        return { valid: false, reason: 'is_memo_key' };
      }

      return { valid: false, reason: 'mismatch' };
    } catch (err: any) {
      return {
        valid: false,
        reason: 'rpc_error',
        message: err?.message || 'RPC error',
      };
    }
  }

  static async listActiveAccounts(): Promise<ActiveAccountSummary[]> {
    const records = await storeAll();
    return records.map((rec) => {
      const sess = unlockedSessions.get(rec.username);
      return {
        username: rec.username,
        isUnlocked: Boolean(sess),
        addedAt: rec.addedAt,
        updatedAt: rec.updatedAt,
        unlockedAt: sess ? sess.unlockedAt : null,
      };
    });
  }

  static async hasAccount(username: string): Promise<boolean> {
    const clean = cleanUser(username);
    if (!clean) return false;
    const rec = await storeGet(clean);
    return Boolean(rec);
  }

  static isAccountUnlocked(username: string): boolean {
    const clean = cleanUser(username);
    return Boolean(clean && unlockedSessions.has(clean));
  }

  static async addActiveAccount(
    username: string,
    activeWif: string,
    accountPin: string,
    options?: { skipChainVerification?: boolean; timeoutMs?: number },
  ): Promise<void> {
    if (this.isSystemGateConfigured() && !this.isSystemGateUnlocked()) {
      throw new Error('SYSTEM_GATE_LOCKED');
    }
    const clean = cleanUser(username);
    const trimmedWif = (activeWif || '').trim();
    const trimmedPin = accountPin || '';

    if (!clean) throw new Error('Account username is required');
    if (trimmedPin.trim().length < 4) {
      throw new Error('Per-account PIN/password must be at least 4 characters');
    }

    let privKey: dsteem.PrivateKey;
    try {
      privKey = dsteem.PrivateKey.fromString(trimmedWif);
    } catch {
      throw new Error('Invalid Steem Active WIF key');
    }

    if (!options?.skipChainVerification) {
      const check = await this.verifyActiveWifOnChain(clean, trimmedWif);
      if (!check.valid) {
        throw new Error(`ACTIVE_WIF_${check.reason.toUpperCase()}`);
      }
    }

    const cryptoApi = getCrypto();
    const salt = cryptoApi.getRandomValues(new Uint8Array(16));
    const iv = cryptoApi.getRandomValues(new Uint8Array(12));
    const aesKey = await derivePerAccountAesKey(trimmedPin, salt, ACTIVE_VAULT_KDF_ITERATIONS);
    const encrypted = await cryptoApi.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      aesKey,
      new TextEncoder().encode(trimmedWif),
    );

    const existing = await storeGet(clean);
    const now = Date.now();
    const record: ActiveAccountRecord = {
      username: clean,
      salt: toBase64(salt),
      iv: toBase64(iv),
      ciphertext: toBase64(encrypted),
      kdfIterations: ACTIVE_VAULT_KDF_ITERATIONS,
      addedAt: existing?.addedAt || now,
      updatedAt: now,
    };

    await storeSet(clean, record);

    this.lockActiveAccount(clean, true);
    unlockedSessions.set(clean, {
      privateKey: privKey,
      publicKey: privKey.createPublic().toString(),
      unlockedAt: now,
      timer: null,
    });
    scheduleAutoLock(clean, options?.timeoutMs ?? ACTIVE_VAULT_AUTO_LOCK_MS);
    emitStatusChange();
  }

  static async unlockActiveAccount(
    username: string,
    accountPin: string,
    timeoutMs = ACTIVE_VAULT_AUTO_LOCK_MS,
  ): Promise<void> {
    if (this.isSystemGateConfigured() && !this.isSystemGateUnlocked()) {
      throw new Error('SYSTEM_GATE_LOCKED');
    }
    const clean = cleanUser(username);
    if (!clean) throw new Error('Account username is required');
    const record = await storeGet(clean);
    if (!record) throw new Error(`Active account @${clean} is not stored`);

    const cryptoApi = getCrypto();
    const salt = fromBase64(record.salt);
    const iv = fromBase64(record.iv);
    const ciphertext = fromBase64(record.ciphertext);

    const aesKey = await derivePerAccountAesKey(
      accountPin,
      salt,
      record.kdfIterations || ACTIVE_VAULT_KDF_ITERATIONS,
    );

    let wifPlaintext: string;
    try {
      const decrypted = await cryptoApi.subtle.decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource },
        aesKey,
        ciphertext as BufferSource,
      );
      wifPlaintext = new TextDecoder().decode(decrypted).trim();
    } catch {
      throw new Error('INCORRECT_ACCOUNT_PIN');
    }

    const privKey = dsteem.PrivateKey.fromString(wifPlaintext);

    this.lockActiveAccount(clean, true);
    unlockedSessions.set(clean, {
      privateKey: privKey,
      publicKey: privKey.createPublic().toString(),
      unlockedAt: Date.now(),
      timer: null,
    });
    scheduleAutoLock(clean, timeoutMs);
    emitStatusChange();
  }

  static touchActiveSession(username: string, timeoutMs = ACTIVE_VAULT_AUTO_LOCK_MS): void {
    const clean = cleanUser(username);
    if (!clean || !unlockedSessions.has(clean)) return;
    scheduleAutoLock(clean, timeoutMs);
  }

  static lockActiveAccount(username: string, silent = false): void {
    const clean = cleanUser(username);
    const session = unlockedSessions.get(clean);
    if (!session) return;
    if (session.timer) clearTimeout(session.timer);
    session.timer = null;
    (session as any).privateKey = null;
    unlockedSessions.delete(clean);
    if (!silent) emitStatusChange();
  }

  static lockAllActiveAccounts(): void {
    const keys = Array.from(unlockedSessions.keys());
    keys.forEach((user) => this.lockActiveAccount(user, true));
    if (keys.length > 0) emitStatusChange();
  }

  static async removeActiveAccount(username: string): Promise<void> {
    const clean = cleanUser(username);
    if (!clean) return;
    this.lockActiveAccount(clean, true);
    await storeDel(clean);
    emitStatusChange();
  }

  static getUnlockedPrivateKey(username: string): dsteem.PrivateKey {
    if (this.isSystemGateConfigured() && !this.isSystemGateUnlocked()) {
      throw new Error('SYSTEM_GATE_LOCKED');
    }
    const clean = cleanUser(username);
    const session = unlockedSessions.get(clean);
    if (!session || !session.privateKey) {
      throw new Error('ACTIVE_ACCOUNT_LOCKED');
    }
    this.touchActiveSession(clean);
    this.touchSystemGate();
    return session.privateKey;
  }

  static async broadcastWithActiveKey(username: string, operations: any[]): Promise<any> {
    if (this.isSystemGateConfigured() && !this.isSystemGateUnlocked()) {
      throw new Error('SYSTEM_GATE_LOCKED');
    }
    const clean = cleanUser(username);
    const privKey = this.getUnlockedPrivateKey(clean);
    return broadcastWithFallback(operations, privKey);
  }
}
