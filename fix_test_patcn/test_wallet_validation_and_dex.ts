import fs from 'fs';
import path from 'path';
import {
  cleanAccountName,
  isValidSteemAccountFormat,
  buildLimitOrderCreateOp,
  buildLimitOrderCancelOp,
  formatDsteemExpiration,
  generateUniqueOrderId,
  parseSteemRpcError,
} from '../src/services/steem/activeWalletService';
import ukLocale from '../src/locales/uk';
import enLocale from '../src/locales/en';
import esLocale from '../src/locales/es';
import koLocale from '../src/locales/ko';

console.log('=== Stage 5: Full Wallet Validation, Navigation & DEX Regression Suite ===\n');

let passed = 0;
let failed = 0;

function assert(condition: boolean, label: string) {
  if (condition) {
    passed++;
    console.log(`  ✓ ${label}`);
  } else {
    failed++;
    console.error(`  ✗ FAIL: ${label}`);
  }
}

// 1. Account Validator (isValidSteemAccountFormat)
console.log('--- 1. Steem Account Validator ---');
assert(cleanAccountName('  @@Steem.DAO ') === 'steem.dao', 'cleanAccountName normalizes prefix, case, spaces and keeps dot');

const validNames = ['steem.dao', 'community.name', 'steem-plus.app', 'alice', 'bob-the-builder', 'dan1'];
for (const name of validNames) {
  assert(isValidSteemAccountFormat(name) === true, `Accepts valid account: "${name}"`);
}

const invalidNames = [
  'a.b',
  'st.dao',
  'steem.da',
  'steem..dao',
  'steem--dao',
  '.steem',
  'steem.',
  '-steem',
  'steem-',
  'steem.-dao',
  'steem-.dao',
  'ab',
  'abcdefghijklmnopq',
  '1alice',
  'steem.1dao',
];
for (const name of invalidNames) {
  assert(isValidSteemAccountFormat(name) === false, `Rejects invalid account: "${name}"`);
}

// 2. Active Wallet RPC uses exact get_accounts
console.log('\n--- 2. Account Existence RPC Strategy ---');
const activeWalletServiceSrc = fs.readFileSync(
  path.resolve('src/services/steem/activeWalletService.ts'),
  'utf8',
);
assert(
  activeWalletServiceSrc.includes("condenser_api.get_accounts"),
  'activeWalletService uses condenser_api.get_accounts',
);
assert(
  !activeWalletServiceSrc.includes("condenser_api.lookup_accounts"),
  'activeWalletService no longer uses lookup_accounts for existence checks',
);

// 3. DEX Operation Builder & @blazeapps/dsteem Compatibility
console.log('\n--- 3. DEX Operation Builder & dsteem Compatibility ---');
const orderId = generateUniqueOrderId([{ orderid: Math.floor(Date.now() / 1000) % 2147483647 }]);
assert(Number.isInteger(orderId) && orderId > 0 && orderId <= 2147483647, `Generated orderId in uint32 range: ${orderId}`);

const exp = formatDsteemExpiration('2027-02-01T12:34:56.789Z');
assert(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(exp), `Expiration matches YYYY-MM-DDTHH:mm:ss without Z: "${exp}"`);
const dsteemEpoch = Math.floor(new Date(`${exp}Z`).getTime() / 1000);
assert(Number.isFinite(dsteemEpoch) && dsteemEpoch > 0, `dsteem epoch serialization valid: ${dsteemEpoch}`);

const createOp = buildLimitOrderCreateOp({
  owner: '@Alice',
  orderId,
  amountToSell: 1,
  sellAsset: 'STEEM',
  minToReceive: 0.19,
  receiveAsset: 'SBD',
  fillOrKill: false,
  expirationIso: '2027-02-01T12:34:56Z',
});
assert(createOp[0] === 'limit_order_create', 'buildLimitOrderCreateOp name matches');
assert(createOp[1].owner === 'alice', 'Owner cleaned to lowercase without @');
assert(createOp[1].amount_to_sell === '1.000 STEEM', 'amount_to_sell formatted to 3 decimals');
assert(createOp[1].min_to_receive === '0.190 SBD', 'min_to_receive formatted to 3 decimals');
assert(createOp[1].expiration === '2027-02-01T12:34:56', 'expiration stripped of trailing Z');
assert(createOp[1].fill_or_kill === false, 'fill_or_kill serialized as boolean');

const cancelOp = buildLimitOrderCancelOp('@Alice', orderId);
assert(cancelOp[0] === 'limit_order_cancel' && cancelOp[1].owner === 'alice' && cancelOp[1].orderid === orderId, 'buildLimitOrderCancelOp builds clean cancel payload');

let rejectedDust = false;
try {
  buildLimitOrderCreateOp({
    owner: 'alice',
    orderId: 7,
    amountToSell: 0.0004,
    sellAsset: 'STEEM',
    minToReceive: 1,
    receiveAsset: 'SBD',
  });
} catch {
  rejectedDust = true;
}
assert(rejectedDust, 'buildLimitOrderCreateOp rejects sub-0.001 amounts');

assert(
  parseSteemRpcError(new Error('Assert Exception: Limit order has already expired')).includes('already expired'),
  'parseSteemRpcError formats expired order message',
);
assert(
  parseSteemRpcError(new Error('Assert Exception: You may not update an existing order')).includes('already exists'),
  'parseSteemRpcError formats orderid collision message',
);

// 4. UI & Architecture Integrity
console.log('\n--- 4. UI & Architecture Integrity ---');
const headerRightSrc = fs.readFileSync(path.resolve('src/components/header/HeaderRightActions.tsx'), 'utf8');
assert(!headerRightSrc.includes("setActiveModal('hiddenWallet')"), 'HeaderRightActions stays isolated (no hiddenWallet trigger)');
assert(!headerRightSrc.includes("t('wallet')"), 'HeaderRightActions stays isolated (no wallet button)');

const readerHeaderSrc = fs.readFileSync(path.resolve('src/components/reader/ReaderTopHeader.tsx'), 'utf8');
assert(readerHeaderSrc.includes("setActiveModal('hiddenWallet')"), 'ReaderTopHeader provides direct autonomous wallet button');
assert(readerHeaderSrc.includes('Wallet'), 'ReaderTopHeader renders Wallet icon');

const keysVaultSrc = fs.readFileSync(path.resolve('src/components/modals/keys/KeysVaultSection.tsx'), 'utf8');
assert(keysVaultSrc.includes("setActiveModal('hiddenWallet', { targetAccount: acc })"), 'KeysVaultSection provides wallet shortcut with targetAccount');

const dexPanelSrc = fs.readFileSync(path.resolve('src/components/wallet/dex/SteemDexPanel.tsx'), 'utf8');
assert(dexPanelSrc.includes('SteemDexOrderConfirmModal'), 'SteemDexPanel integrates SteemDexOrderConfirmModal');
assert(!dexPanelSrc.includes('confirmDialog('), 'SteemDexPanel no longer uses short confirmDialog calls');

const confirmModalSrc = fs.readFileSync(path.resolve('src/components/wallet/dex/SteemDexOrderConfirmModal.tsx'), 'utf8');
assert(confirmModalSrc.includes('createPortal'), 'SteemDexOrderConfirmModal renders in portal for proper viewport centering');
assert(confirmModalSrc.includes('BaseModal'), 'SteemDexOrderConfirmModal reuses global BaseModal');
const requiredModalTokens = [
  'walletDexConfirmYouSell',
  'walletDexConfirmMinReceive',
  'walletDexConfirmRate',
  'walletDexConfirmMode',
  'walletDexConfirmExpiry',
  'walletDexConfirmAccount',
  'walletDexConfirmSigner',
  'walletDexConfirmRetryErrorLabel',
];
for (const key of requiredModalTokens) {
  assert(confirmModalSrc.includes(key), `SteemDexOrderConfirmModal displays ${key}`);
}

// 5. Localization Parity (uk, en, es, ko)
console.log('\n--- 5. Localization Parity (uk, en, es, ko) ---');
const dicts = [
  { code: 'uk', data: ukLocale.translations as Record<string, string> },
  { code: 'en', data: enLocale.translations as Record<string, string> },
  { code: 'es', data: esLocale.translations as Record<string, string> },
  { code: 'ko', data: koLocale.translations as Record<string, string> },
];

const ukKeys = Object.keys(dicts[0].data);
for (const { code, data } of dicts) {
  const missing = ukKeys.filter((k) => !(k in data));
  const extra = Object.keys(data).filter((k) => !(k in dicts[0].data));
  assert(missing.length === 0 && extra.length === 0, `[${code}] exact key parity with uk (${Object.keys(data).length} keys)`);
  for (const key of requiredModalTokens) {
    assert(Boolean(data[key] && data[key].trim().length > 0), `[${code}] has non-empty "${key}"`);
  }
  assert(Boolean(data.wallet && data.openWalletBtn), `[${code}] has wallet & openWalletBtn`);
}

console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) {
  process.exit(1);
}
