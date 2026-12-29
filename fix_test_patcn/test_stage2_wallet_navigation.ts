import fs from 'fs';
import path from 'path';
import ukTranslations from '../src/locales/uk';
import enTranslations from '../src/locales/en';
import esTranslations from '../src/locales/es';
import koTranslations from '../src/locales/ko';

console.log('=== Stage 2: Wallet Autonomous Navigation & Editor Isolation Test ===\n');

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    passed++;
    console.log(`  ✓ ${msg}`);
  } else {
    failed++;
    console.error(`  ✗ FAIL: ${msg}`);
  }
}

// 1. Check Editor Isolation: HeaderRightActions.tsx MUST NOT contain wallet button
console.log('--- 1. Editor Isolation (HeaderRightActions.tsx) ---');
const headerRightActionsPath = path.resolve('src/components/header/HeaderRightActions.tsx');
const headerRightActionsCode = fs.readFileSync(headerRightActionsPath, 'utf8');

assert(!headerRightActionsCode.includes("setActiveModal('hiddenWallet')"), 'HeaderRightActions does not open hiddenWallet');
assert(!headerRightActionsCode.includes("t('wallet')"), 'HeaderRightActions does not reference wallet string');
assert(!headerRightActionsCode.includes("t('openWalletBtn')"), 'HeaderRightActions does not reference openWalletBtn string');

// 2. Check Reader Navigation: ReaderTopHeader.tsx MUST contain autonomous Wallet button
console.log('\n--- 2. Reader Navigation (ReaderTopHeader.tsx) ---');
const readerTopHeaderPath = path.resolve('src/components/reader/ReaderTopHeader.tsx');
const readerTopHeaderCode = fs.readFileSync(readerTopHeaderPath, 'utf8');

assert(readerTopHeaderCode.includes("useModalStore.getState().setActiveModal('hiddenWallet')"), 'ReaderTopHeader opens hiddenWallet directly via useModalStore');
assert(readerTopHeaderCode.includes("Wallet"), 'ReaderTopHeader imports and uses Wallet icon');
assert(readerTopHeaderCode.includes("t('wallet')"), 'ReaderTopHeader renders t("wallet") label');

// 3. Check Keys Vault: KeysVaultSection.tsx MUST have "Open Wallet" button
console.log('\n--- 3. Keys Vault Access (KeysVaultSection.tsx) ---');
const keysVaultSectionPath = path.resolve('src/components/modals/keys/KeysVaultSection.tsx');
const keysVaultSectionCode = fs.readFileSync(keysVaultSectionPath, 'utf8');

assert(keysVaultSectionCode.includes("useModalStore.getState().setActiveModal('hiddenWallet', { targetAccount: acc })"), 'KeysVaultSection opens hiddenWallet with targetAccount');
assert(keysVaultSectionCode.includes("t('openWalletBtn')"), 'KeysVaultSection renders t("openWalletBtn") tooltip');

// 4. Localization Parity
console.log('\n--- 4. Localization Parity (uk, en, es, ko) ---');
const locales = [
  { lang: 'uk', dict: ukTranslations.translations },
  { lang: 'en', dict: enTranslations.translations },
  { lang: 'es', dict: esTranslations.translations },
  { lang: 'ko', dict: koTranslations.translations },
];

for (const { lang, dict } of locales) {
  assert(Boolean((dict as any).wallet), `[${lang}] has "wallet" key: "${(dict as any).wallet}"`);
  assert(Boolean((dict as any).openWalletBtn), `[${lang}] has "openWalletBtn" key: "${(dict as any).openWalletBtn}"`);
}

// Check key count parity with UK
const ukKeys = Object.keys(ukTranslations.translations);
for (const { lang, dict } of locales) {
  if (lang === 'uk') continue;
  const targetKeys = Object.keys(dict);
  const diff = ukKeys.filter(k => !(k in dict));
  assert(diff.length === 0, `[${lang}] is 100% key-synchronized with uk (missing ${diff.length} keys)`);
}

console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) {
  process.exit(1);
}
