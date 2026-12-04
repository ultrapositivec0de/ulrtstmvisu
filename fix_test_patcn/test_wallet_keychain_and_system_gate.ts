import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ActiveVaultService,
  ACTIVE_VAULT_KEYCHAIN_CONSENT_KEY,
  ACTIVE_VAULT_SYSTEM_GATE_KEY,
  ACTIVE_VAULT_KDF_ITERATIONS,
} from '../src/services/security/activeVaultService';
import { generateLocalSteemKeyBundle } from '../src/services/steem/accountKeygenService';
import { translations as uk } from '../src/locales/uk';
import { translations as en } from '../src/locales/en';
import { translations as es } from '../src/locales/es';
import { translations as ko } from '../src/locales/ko';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    setItem: (key: string, val: string) => {
      store.set(key, String(val));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  return store;
}

const REQUIRED_WALLET_LOCALE_KEYS = [
  'walletKeychainRiskTitle',
  'walletKeychainRiskDesc',
  'walletKeychainConsentCheckbox',
  'walletKeychainConsentConfirmBtn',
  'walletKeychainConsentAcceptedBadge',
  'walletKeychainConsentRevokeTitle',
  'walletKeychainConsentRequiredHint',
  'walletSystemGateTitle',
  'walletSystemGateDesc',
  'walletSystemGateUseKeychainBtn',
  'walletSystemGateDevSectionTitle',
  'walletSystemGatePasscodeLabel',
  'walletSystemGatePasscodePlaceholder',
  'walletSystemGateUnlockBtn',
  'walletSystemGateSetupNotice',
  'walletSystemGateSetupConfirmLabel',
  'walletSystemGateNewPassLabel',
  'walletSystemGateTestUnlockBtn',
  'walletSystemGateOptionalPassToggle',
  'walletSystemGateSetupBtn',
  'walletSystemGateErrWrongPasscode',
  'walletSystemGateErrTooShort',
  'walletSystemGateErrMismatch',
  'walletSystemGateUnlockedBadge',
  'walletSystemGateLockBtn',
  'walletSystemGateLockedBanner',
] as const;

async function main() {
  const storageMap = installMemoryLocalStorage();

  // 1. Keychain personal consent gate defaults to false and toggles cleanly
  assert.equal(ActiveVaultService.hasAcceptedKeychainConsent(), false);
  ActiveVaultService.setAcceptedKeychainConsent(true);
  assert.equal(storageMap.get(ACTIVE_VAULT_KEYCHAIN_CONSENT_KEY), 'accepted');
  assert.equal(ActiveVaultService.hasAcceptedKeychainConsent(), true);
  ActiveVaultService.setAcceptedKeychainConsent(false);
  assert.equal(ActiveVaultService.hasAcceptedKeychainConsent(), false);

  // 2. PBKDF2-SHA256 system gate verifier generation & constant-time verification
  await assert.rejects(
    () => ActiveVaultService.createSystemGateVerifier('12345'),
    /SYSTEM_PASSCODE_TOO_SHORT/,
  );

  const verifierA = await ActiveVaultService.createSystemGateVerifier('dev-passcode-alpha');
  const verifierB = await ActiveVaultService.createSystemGateVerifier('dev-passcode-alpha');
  assert.notEqual(verifierA, verifierB, 'Each verifier must use a fresh CSPRNG 16-byte salt');
  assert.match(
    verifierA,
    new RegExp(`^pbkdf2\\$${ACTIVE_VAULT_KDF_ITERATIONS}\\$[0-9a-f]{32}\\$[0-9a-f]{64}$`),
  );

  assert.equal(
    await ActiveVaultService.verifySystemGateVerifier('dev-passcode-alpha', verifierA),
    true,
  );
  assert.equal(
    await ActiveVaultService.verifySystemGateVerifier('wrong-passcode', verifierA),
    false,
  );
  assert.equal(
    await ActiveVaultService.verifySystemGateVerifier('dev-passcode-alpha', 'pbkdf2$1000$aa$bb'),
    false,
  );

  // 3. Personal 1-click local test session (when no build/custom passcode is set)
  assert.equal(ActiveVaultService.isSystemGateConfigured(), false);
  assert.equal(ActiveVaultService.isSystemGateUnlocked(), false);
  ActiveVaultService.unlockLocalTestSession(15_000);
  assert.equal(ActiveVaultService.isSystemGateUnlocked(), true);
  assert.equal(ActiveVaultService.isSystemGateConfigured(), false);
  ActiveVaultService.lockSystemGate();
  assert.equal(ActiveVaultService.isSystemGateUnlocked(), false);

  // 4. System gate local configuration, locking, and hard cryptographic vault enforcement
  await ActiveVaultService.configureLocalSystemGatePasscode('dev-vault-pass-99', 15_000);
  assert.throws(() => ActiveVaultService.unlockLocalTestSession(), /SYSTEM_GATE_ALREADY_CONFIGURED/);
  assert.equal(ActiveVaultService.isSystemGateConfigured(), true);
  assert.equal(ActiveVaultService.isSystemGateUnlocked(), true);
  assert.ok(storageMap.get(ACTIVE_VAULT_SYSTEM_GATE_KEY)?.startsWith(`pbkdf2$${ACTIVE_VAULT_KDF_ITERATIONS}$`));

  // Add an Active account while unlocked
  const bundle = generateLocalSteemKeyBundle('dev_test_user');
  await ActiveVaultService.addActiveAccount(
    'dev_test_user',
    bundle.keys.active.privateWif,
    'pin-4321',
    { skipChainVerification: true, timeoutMs: 15_000 },
  );
  assert.equal(ActiveVaultService.isAccountUnlocked('dev_test_user'), true);

  // Locking system gate MUST also clear unlocked Active accounts from memory
  ActiveVaultService.lockSystemGate();
  assert.equal(ActiveVaultService.isSystemGateUnlocked(), false);
  assert.equal(ActiveVaultService.isAccountUnlocked('dev_test_user'), false);

  // When system gate is configured & locked, adding, unlocking, retrieving keys, and broadcasting MUST fail
  await assert.rejects(
    () =>
      ActiveVaultService.addActiveAccount(
        'second_user',
        bundle.keys.active.privateWif,
        'pin-9999',
        { skipChainVerification: true },
      ),
    /SYSTEM_GATE_LOCKED/,
  );
  await assert.rejects(
    () => ActiveVaultService.unlockActiveAccount('dev_test_user', 'pin-4321'),
    /SYSTEM_GATE_LOCKED/,
  );
  assert.throws(
    () => ActiveVaultService.getUnlockedPrivateKey('dev_test_user'),
    /SYSTEM_GATE_LOCKED/,
  );
  await assert.rejects(
    () => ActiveVaultService.broadcastWithActiveKey('dev_test_user', []),
    /SYSTEM_GATE_LOCKED/,
  );

  // Wrong system passcode cannot unlock
  assert.equal(await ActiveVaultService.unlockSystemGate('incorrect-gate-pass'), false);
  assert.equal(ActiveVaultService.isSystemGateUnlocked(), false);

  // Correct system passcode unlocks, then per-account PIN unlocks the Active key
  assert.equal(await ActiveVaultService.unlockSystemGate('dev-vault-pass-99', 15_000), true);
  assert.equal(ActiveVaultService.isSystemGateUnlocked(), true);

  await ActiveVaultService.unlockActiveAccount('dev_test_user', 'pin-4321', 15_000);
  const pubRecovered = ActiveVaultService.getUnlockedPrivateKey('dev_test_user')
    .createPublic('STM')
    .toString();
  assert.equal(pubRecovered, bundle.keys.active.publicKey);

  // Clean up test state
  await ActiveVaultService.removeActiveAccount('dev_test_user');
  ActiveVaultService.resetLocalSystemGate();
  assert.equal(ActiveVaultService.isSystemGateConfigured(), false);
  assert.equal(ActiveVaultService.isSystemGateUnlocked(), false);

  // 4. Static audit of wallet UI components & locales
  const root = process.cwd();
  const modalSrc = fs.readFileSync(
    path.join(root, 'src/components/wallet/HiddenWalletModal.tsx'),
    'utf8',
  );
  const gateSrc = fs.readFileSync(
    path.join(root, 'src/components/wallet/HiddenWalletGate.tsx'),
    'utf8',
  );
  const sysGateViewSrc = fs.readFileSync(
    path.join(root, 'src/components/wallet/HiddenWalletSystemGateView.tsx'),
    'utf8',
  );
  const keychainPanelSrc = fs.readFileSync(
    path.join(root, 'src/components/wallet/HiddenWalletKeychainPanel.tsx'),
    'utf8',
  );

  assert.match(modalSrc, /useState<ActiveSignerMode>\('KEYCHAIN'\)/);
  assert.match(modalSrc, /ActiveVaultService\.lockSystemGate\(\)/);
  assert.match(modalSrc, /ActiveVaultService\.lockAllActiveAccounts\(\)/);
  assert.match(modalSrc, /visibilitychange/);
  assert.match(modalSrc, /activeTab === 'ops'[\s\S]*keychainConsentAccepted[\s\S]*systemGateUnlocked/);
  assert.match(sysGateViewSrc, /unlockLocalTestSession/);
  assert.match(sysGateViewSrc, /setAcceptedDisclaimer\(true\)/);

  // HiddenWalletGate renders HiddenWalletSystemGateView immediately if systemGateUnlocked is false
  const gateEarlyReturnIdx = gateSrc.indexOf('if (!systemGateUnlocked)');
  const addAccountFormIdx = gateSrc.indexOf('handleAddAccount');
  assert.ok(gateEarlyReturnIdx > 0 && gateEarlyReturnIdx < addAccountFormIdx);
  assert.match(gateSrc, /<HiddenWalletSystemGateView/);
  assert.match(gateSrc, /ActiveVaultService\.hasAcceptedDisclaimer\(\)/);

  // Keychain panel renders consent gate before account/ops controls
  assert.match(keychainPanelSrc, /!consentAccepted/);
  assert.match(keychainPanelSrc, /walletKeychainConsentCheckbox/);

  // No raw white classes or window.alert/open in newly modified wallet views
  for (const [name, src] of [
    ['HiddenWalletModal', modalSrc],
    ['HiddenWalletGate', gateSrc],
    ['HiddenWalletSystemGateView', sysGateViewSrc],
    ['HiddenWalletKeychainPanel', keychainPanelSrc],
  ]) {
    assert.ok(!/window\.alert|window\.open/.test(src), `${name} must not call window.alert/open`);
    assert.ok(!/\bbg-white\b|\btext-white\b/.test(src), `${name} must use semantic CSS tokens`);
  }

  // All 4 locale dictionaries contain non-empty values for every new wallet key
  for (const key of REQUIRED_WALLET_LOCALE_KEYS) {
    for (const [localeName, dict] of [
      ['uk', uk],
      ['en', en],
      ['es', es],
      ['ko', ko],
    ] as const) {
      const value = (dict as Record<string, string>)[key];
      assert.ok(
        typeof value === 'string' && value.trim().length > 0,
        `Missing locale key "${key}" in ${localeName}.ts`,
      );
    }
  }

  console.log('Wallet Keychain consent & Private Vault system gate verification tests passed!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
