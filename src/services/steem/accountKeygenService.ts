import * as dsteem from '@blazeapps/dsteem';
import { cleanAccountName, type AccountAuthorityKeys } from './activeWalletService';

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export interface GeneratedKeyPair {
  role: 'owner' | 'active' | 'posting' | 'memo';
  publicKey: string;
  privateWif: string;
}

export interface GeneratedSteemKeyBundle {
  accountName: string;
  masterPassword: string;
  createdAtIso: string;
  keys: {
    owner: GeneratedKeyPair;
    active: GeneratedKeyPair;
    posting: GeneratedKeyPair;
    memo: GeneratedKeyPair;
  };
}

function getCrypto(): Crypto {
  const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (!c?.getRandomValues) {
    throw new Error('Cryptographic random generator is unavailable');
  }
  return c;
}

/**
 * Generates a high-entropy 52-character master password prefixed with 'P5'
 * from 38 CSPRNG random bytes using rejection sampling over Base58.
 */
export function generateMasterPassword(): string {
  const cryptoApi = getCrypto();
  const targetLen = 50;
  let result = 'P5';
  const buf = new Uint8Array(96);

  while (result.length < targetLen + 2) {
    cryptoApi.getRandomValues(buf);
    for (let i = 0; i < buf.length && result.length < targetLen + 2; i++) {
      // Rejection sampling to avoid modulo bias (256 - (256 % 58) = 232)
      if (buf[i] < 232) {
        result += BASE58_ALPHABET[buf[i] % 58];
      }
    }
  }
  return result;
}

/**
 * Locally derives deterministic Owner, Active, Posting, and Memo keypairs
 * from a CSPRNG master password via @blazeapps/dsteem. Private keys never leave the device.
 */
export function generateLocalSteemKeyBundle(accountName: string): GeneratedSteemKeyBundle {
  const cleanName = cleanAccountName(accountName);
  if (!cleanName) {
    throw new Error('Account name is required to derive Steem keys');
  }

  const masterPassword = generateMasterPassword();
  const roles: Array<'owner' | 'active' | 'posting' | 'memo'> = ['owner', 'active', 'posting', 'memo'];
  const derived = {} as Record<'owner' | 'active' | 'posting' | 'memo', GeneratedKeyPair>;

  for (const role of roles) {
    const priv = dsteem.PrivateKey.fromLogin(cleanName, masterPassword, role);
    derived[role] = {
      role,
      privateWif: priv.toString(),
      publicKey: priv.createPublic('STM').toString(),
    };
  }

  return {
    accountName: cleanName,
    masterPassword,
    createdAtIso: new Date().toISOString(),
    keys: derived,
  };
}

/**
 * Extracts strictly public STM keys for blockchain creation transactions.
 */
export function extractPublicAuthorityKeys(bundle: GeneratedSteemKeyBundle): AccountAuthorityKeys {
  return {
    ownerPublicKey: bundle.keys.owner.publicKey,
    activePublicKey: bundle.keys.active.publicKey,
    postingPublicKey: bundle.keys.posting.publicKey,
    memoPublicKey: bundle.keys.memo.publicKey,
  };
}

export function formatKeyBundleAsText(bundle: GeneratedSteemKeyBundle): string {
  return [
    '============================================================',
    `STEEM ACCOUNT KEY BACKUP — @${bundle.accountName}`,
    `Generated (Local CSPRNG): ${bundle.createdAtIso}`,
    '============================================================',
    '',
    'CRITICAL: Keep this file offline and encrypted. Never share your',
    'Master Password, Owner WIF, or Active WIF with anyone.',
    '',
    `Master Password : ${bundle.masterPassword}`,
    '',
    `[OWNER]   Public: ${bundle.keys.owner.publicKey}`,
    `          Private WIF: ${bundle.keys.owner.privateWif}`,
    '',
    `[ACTIVE]  Public: ${bundle.keys.active.publicKey}`,
    `          Private WIF: ${bundle.keys.active.privateWif}`,
    '',
    `[POSTING] Public: ${bundle.keys.posting.publicKey}`,
    `          Private WIF: ${bundle.keys.posting.privateWif}`,
    '',
    `[MEMO]    Public: ${bundle.keys.memo.publicKey}`,
    `          Private WIF: ${bundle.keys.memo.privateWif}`,
    '============================================================',
    '',
  ].join('\n');
}

export function formatKeyBundleAsJson(bundle: GeneratedSteemKeyBundle): string {
  return JSON.stringify(
    {
      format: 'steem-account-keys-v1',
      account: bundle.accountName,
      createdAt: bundle.createdAtIso,
      masterPassword: bundle.masterPassword,
      keys: {
        owner: { public: bundle.keys.owner.publicKey, privateWif: bundle.keys.owner.privateWif },
        active: { public: bundle.keys.active.publicKey, privateWif: bundle.keys.active.privateWif },
        posting: { public: bundle.keys.posting.publicKey, privateWif: bundle.keys.posting.privateWif },
        memo: { public: bundle.keys.memo.publicKey, privateWif: bundle.keys.memo.privateWif },
      },
    },
    null,
    2,
  );
}
