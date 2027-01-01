import { get, set, del } from 'idb-keyval';
import { broadcastWithFallback } from '../lib/steem';
import { loadBuffer, loadDSteem } from './steem/dsteemLoader';
import {
  POSTING_VAULT_STORAGE_KEYS,
  decryptWithMasterKey,
  encryptWithMasterKey,
  generateMasterKey,
  unwrapMasterKeyWithPin,
  wrapMasterKeyWithPin,
  type EncryptedPayload,
  type VaultAccount,
  type WrappedMasterKey,
} from './security/vaultCrypto';
import {
  clearAllVaultApiKeys,
  deleteLegacyPexelsKey,
  deleteVaultApiKey,
  getLegacyPexelsKey,
  getVaultApiKey,
  saveLegacyPexelsKey,
  saveVaultApiKey,
  type VaultCipherAdapter,
} from './security/vaultApiKeys';

const ACCOUNTS_KEY = POSTING_VAULT_STORAGE_KEYS.accounts;
const WRAPPED_MK_KEY = POSTING_VAULT_STORAGE_KEYS.wrappedMk;

export class SecurityService {
  private static masterKey: CryptoKey | null = null;
  private static sessionTimer: ReturnType<typeof setTimeout> | null = null;
  private static onStatusChange: ((unlocked: boolean) => void) | null = null;

  private static get cipherAdapter(): VaultCipherAdapter {
    return {
      isLocked: () => this.isLocked(),
      encryptData: (data) => this.encryptData(data),
      decryptData: (ct, iv) => this.decryptData(ct, iv),
    };
  }

  /**
   * Первинне налаштування: генерація Master Key та захист його ПІН-кодом
   */
  static async setup(pin: string): Promise<void> {
    const masterKey = await generateMasterKey();
    const wrappedData = await wrapMasterKeyWithPin(masterKey, pin);
    await set(WRAPPED_MK_KEY, wrappedData);

    this.masterKey = masterKey;
    if (this.onStatusChange) this.onStatusChange(true);
  }

  /**
   * Розблокування: отримання Master Key у пам'ять за допомогою ПІН-коду
   */
  static async unlock(pin: string, timeoutMs: number = 3600000): Promise<void> {
    const data = await get<WrappedMasterKey>(WRAPPED_MK_KEY);
    if (!data) throw new Error('Vault not configured. Please set a PIN first.');

    this.masterKey = await unwrapMasterKeyWithPin(data, pin);

    if (this.sessionTimer) clearTimeout(this.sessionTimer);
    this.sessionTimer = setTimeout(() => this.lock(), timeoutMs);

    if (this.onStatusChange) this.onStatusChange(true);
  }

  /**
   * Закриття сесії
   */
  static lock(): void {
    this.masterKey = null;
    if (this.sessionTimer) {
      clearTimeout(this.sessionTimer);
      this.sessionTimer = null;
    }
    if (this.onStatusChange) this.onStatusChange(false);
  }

  static isLocked(): boolean {
    return this.masterKey === null;
  }

  static touchSession(timeoutMs: number = 3600000): void {
    if (this.masterKey) {
      if (this.sessionTimer) clearTimeout(this.sessionTimer);
      this.sessionTimer = setTimeout(() => this.lock(), timeoutMs);
    }
  }

  static setStatusCallback(cb: (unlocked: boolean) => void) {
    this.onStatusChange = cb;
  }

  static async encryptData(data: string): Promise<EncryptedPayload> {
    if (!this.masterKey) throw new Error('Vault is locked');
    return encryptWithMasterKey(this.masterKey, data);
  }

  static async decryptData(ciphertextBase64: string, ivBase64: string): Promise<string> {
    if (!this.masterKey) throw new Error('Vault is locked');
    return decryptWithMasterKey(this.masterKey, ciphertextBase64, ivBase64);
  }

  // --- Акаунти сейфа ---

  static async getAccounts(): Promise<VaultAccount[]> {
    const data = await get<VaultAccount[]>(ACCOUNTS_KEY);
    return data || [];
  }

  private static async getDecryptedWif(
    username: string,
    lockedMessage: string,
    normalize = false,
  ): Promise<{ wif: string; cleanUser: string }> {
    if (this.isLocked()) throw new Error(lockedMessage);
    const cleanUser = normalize ? (username || '').replace(/^@+/, '').trim() : username;
    const accounts = await this.getAccounts();
    const account = accounts.find((a) =>
      normalize
        ? (a.username || '').replace(/^@+/, '').trim() === cleanUser
        : a.username === cleanUser,
    );
    if (!account) {
      throw new Error(
        normalize ? `Account @${cleanUser} not found in Vault` : `Account @${cleanUser} not found`,
      );
    }
    const wif = await this.decryptData(account.ciphertext, account.iv);
    return { wif, cleanUser };
  }

  static async saveKey(username: string, wif: string): Promise<void> {
    if (this.isLocked()) throw new Error('Please enter PIN first');

    const { ciphertext, iv } = await this.encryptData(wif);
    const accounts = await this.getAccounts();
    const newAccount: VaultAccount = { username, ciphertext, iv };
    const existingIdx = accounts.findIndex((a) => a.username === username);

    if (existingIdx >= 0) {
      accounts[existingIdx] = newAccount;
    } else {
      accounts.push(newAccount);
    }

    await set(ACCOUNTS_KEY, accounts);
  }

  static async deleteAccount(username: string): Promise<void> {
    const accounts = await this.getAccounts();
    await set(
      ACCOUNTS_KEY,
      accounts.filter((a) => a.username !== username),
    );
  }

  // --- Підпис і трансляція операцій ---

  static async broadcastCustomJson(client: any, customJson: any, username: string): Promise<any> {
    const { wif } = await this.getDecryptedWif(username, 'Vault is locked');

    try {
      const dsteem = await loadDSteem();
      const privateKey = dsteem.PrivateKey.fromString(wif);

      if (client.broadcast.customJson) {
        return await client.broadcast.customJson(
          customJson.required_auths,
          customJson.required_posting_auths,
          customJson.id,
          customJson.json,
          privateKey,
        );
      }
      const op = ['custom_json', customJson];
      return await client.broadcast.sendOperations([op], privateKey);
    } catch (e: any) {
      if (e.message && e.message.includes('missing required posting authority')) {
        throw new Error('Invalid Posting Key or unauthorized.', { cause: e });
      }
      throw e;
    }
  }

  static async broadcastDeleteComment(_client: any, author: string, permlink: string): Promise<any> {
    const { wif } = await this.getDecryptedWif(author, 'Vault is locked. Enter PIN.');

    try {
      const dsteem = await loadDSteem();
      const privateKey = dsteem.PrivateKey.fromString(wif);
      const op = ['delete_comment', { author, permlink }];
      return await broadcastWithFallback([op], privateKey);
    } catch (err: any) {
      console.error(err);
      throw new Error(`Broadcast logic failed: ${err.message || 'Unknown network error'}`, { cause: err });
    }
  }

  static async broadcastPost(_client: any, comment: any, username: string, options?: any): Promise<any> {
    const { wif } = await this.getDecryptedWif(username, 'Vault is locked. Enter PIN.');

    try {
      const dsteem = await loadDSteem();
      const privateKey = dsteem.PrivateKey.fromString(wif);
      const ops: any[] = [['comment', comment]];
      if (options) {
        ops.push(['comment_options', options]);
      }
      return await broadcastWithFallback(ops, privateKey);
    } catch (e: any) {
      throw new Error('Publish error: ' + e.message, { cause: e });
    }
  }

  static async broadcastVote(_client: any, vote: any, username: string): Promise<any> {
    const { wif } = await this.getDecryptedWif(username, 'Vault is locked. Enter PIN.');

    try {
      const dsteem = await loadDSteem();
      const privateKey = dsteem.PrivateKey.fromString(wif);
      return await broadcastWithFallback([['vote', vote]], privateKey);
    } catch (e: any) {
      throw new Error('Vote error: ' + e.message, { cause: e });
    }
  }

  static async broadcastClaimRewardBalance(
    account: string,
    rewardSteem: string,
    rewardSbd: string,
    rewardVests: string,
  ): Promise<any> {
    const { wif, cleanUser } = await this.getDecryptedWif(account, 'Vault is locked. Enter PIN.', true);

    try {
      const dsteem = await loadDSteem();
      const privateKey = dsteem.PrivateKey.fromString(wif);
      const op = [
        'claim_reward_balance',
        {
          account: cleanUser,
          reward_steem: rewardSteem,
          reward_sbd: rewardSbd,
          reward_vests: rewardVests,
        },
      ];
      return await broadcastWithFallback([op], privateKey);
    } catch (e: any) {
      throw new Error('Claim rewards error: ' + (e?.message || String(e)), { cause: e });
    }
  }

  static async signBuffer(buffer: Uint8Array | ArrayBuffer, username: string): Promise<string> {
    const { wif } = await this.getDecryptedWif(username, 'Vault is locked', true);

    try {
      const [Buf, dsteem] = await Promise.all([loadBuffer(), loadDSteem()]);
      const privateKey = dsteem.PrivateKey.fromString(wif);
      const hash = dsteem.cryptoUtils.sha256(
        Buf.from(buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : buffer),
      );
      return privateKey.sign(hash).toString();
    } catch (e: any) {
      throw new Error('Signing error: ' + e.message, { cause: e });
    }
  }

  /**
   * Формує підпис для завантаження зображення через Keychain
   */
  static async signImageChallengeWithKeychain(file: File | Blob, username: string): Promise<string> {
    const [Buf, arrayBuffer] = await Promise.all([loadBuffer(), file.arrayBuffer()]);
    const fileBuffer = Buf.from(arrayBuffer);
    const prefix = Buf.from('ImageSigningChallenge', 'utf8');
    const dataToSign = Buf.concat([prefix, fileBuffer]);

    return new Promise((resolve, reject) => {
      if (!(window as any).steem_keychain) {
        reject(new Error('Steem Keychain not found'));
        return;
      }

      const message = JSON.stringify(dataToSign);
      (window as any).steem_keychain.requestSignBuffer(
        username,
        message,
        'Posting',
        (response: any) => {
          if (response.success) {
            resolve(response.result);
          } else {
            reject(new Error(response.message || 'Keychain signing failed'));
          }
        },
      );
    });
  }

  // --- Стан і очищення ---

  static async isInitialized(): Promise<boolean> {
    const data = await get(WRAPPED_MK_KEY);
    return !!data;
  }

  static async clearAll(): Promise<void> {
    await del(ACCOUNTS_KEY);
    await del(WRAPPED_MK_KEY);
    this.lock();
  }

  // --- Зашифровані API-ключі ---

  static saveApiKey(serviceName: string, key: string): Promise<void> {
    return saveVaultApiKey(this.cipherAdapter, serviceName, key);
  }

  static getApiKey(serviceName: string): Promise<string | null> {
    return getVaultApiKey(this.cipherAdapter, serviceName);
  }

  static deleteApiKey(serviceName: string): Promise<void> {
    return deleteVaultApiKey(serviceName);
  }

  static clearAllApiKeys(): Promise<void> {
    return clearAllVaultApiKeys();
  }

  static savePexelsKey(key: string): Promise<void> {
    return saveLegacyPexelsKey(this.cipherAdapter, key);
  }

  static getPexelsKey(): Promise<string | null> {
    return getLegacyPexelsKey(this.cipherAdapter);
  }

  static deletePexelsKey(): Promise<void> {
    return deleteLegacyPexelsKey();
  }
}
