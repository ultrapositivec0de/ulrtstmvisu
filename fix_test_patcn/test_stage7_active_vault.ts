import assert from 'node:assert/strict';
import * as dsteem from '@blazeapps/dsteem';
import {
  ActiveVaultService,
  ACTIVE_VAULT_DB_NAME,
  ACTIVE_VAULT_KDF_ITERATIONS,
} from '../src/services/security/activeVaultService';
import {
  generateLocalSteemKeyBundle,
  extractPublicAuthorityKeys,
  formatKeyBundleAsText,
} from '../src/services/steem/accountKeygenService';
import {
  buildTransferOp,
  buildPowerUpOp,
  buildWithdrawVestingOp,
  buildDelegateVestingSharesOp,
  buildLimitOrderCreateOp,
  buildLimitOrderCancelOp,
  buildClaimAccountOp,
  buildCreateClaimedAccountOp,
  buildAccountCreateOp,
  spToVests,
} from '../src/services/steem/activeWalletService';

async function main() {
  assert.equal(ACTIVE_VAULT_DB_NAME, 'steem_private_active_vault_v1');
  assert.equal(ACTIVE_VAULT_KDF_ITERATIONS, 600_000);

  // 1. Keygen verification (CSPRNG + distinct 4 roles + public-only extraction)
  const bundleA = generateLocalSteemKeyBundle('alice_test_acct');
  const bundleB = generateLocalSteemKeyBundle('bob_test_acct');
  assert.ok(bundleA.masterPassword.startsWith('P5'));
  assert.ok(bundleA.masterPassword.length >= 50);

  const pubKeysA = extractPublicAuthorityKeys(bundleA);
  const pubSet = new Set(Object.values(pubKeysA));
  assert.equal(pubSet.size, 4, 'All 4 role public keys must be unique');
  for (const pub of pubSet) {
    assert.ok(pub.startsWith('STM'), `Expected STM public key, got ${pub}`);
  }
  const textBackup = formatKeyBundleAsText(bundleA);
  assert.ok(textBackup.includes(bundleA.masterPassword));
  assert.ok(textBackup.includes(bundleA.keys.active.privateWif));

  // 2. Per-account independent PIN encryption & isolation
  const wifA = bundleA.keys.active.privateWif;
  const wifB = bundleB.keys.active.privateWif;
  const pinA = 'alpha-pin-111';
  const pinB = 'beta-pin-222';

  await ActiveVaultService.addActiveAccount('alice_test_acct', wifA, pinA, {
    skipChainVerification: true,
    timeoutMs: 10_000,
  });
  await ActiveVaultService.addActiveAccount('bob_test_acct', wifB, pinB, {
    skipChainVerification: true,
    timeoutMs: 10_000,
  });

  ActiveVaultService.lockAllActiveAccounts();
  assert.equal(ActiveVaultService.isAccountUnlocked('alice_test_acct'), false);
  assert.equal(ActiveVaultService.isAccountUnlocked('bob_test_acct'), false);

  // Unlocking Alice must succeed with pinA, must NOT unlock Bob, and pinA must fail on Bob
  await ActiveVaultService.unlockActiveAccount('alice_test_acct', pinA, 10_000);
  assert.equal(ActiveVaultService.isAccountUnlocked('alice_test_acct'), true);
  assert.equal(ActiveVaultService.isAccountUnlocked('bob_test_acct'), false);

  await assert.rejects(
    () => ActiveVaultService.unlockActiveAccount('bob_test_acct', pinA, 10_000),
    /INCORRECT_ACCOUNT_PIN/,
  );

  // Unlocking Bob with pinB succeeds independently and restores matching PrivateKey
  await ActiveVaultService.unlockActiveAccount('bob_test_acct', pinB, 10_000);
  const recoveredBobKey = ActiveVaultService.getUnlockedPrivateKey('bob_test_acct');
  assert.equal(
    recoveredBobKey.createPublic('STM').toString(),
    dsteem.PrivateKey.fromString(wifB).createPublic('STM').toString(),
  );

  ActiveVaultService.lockAllActiveAccounts();
  assert.throws(() => ActiveVaultService.getUnlockedPrivateKey('alice_test_acct'), /ACTIVE_ACCOUNT_LOCKED/);

  // 3. Operation payload validation
  const txOp = buildTransferOp({
    from: '@Alice_Test',
    to: 'Bob_Test',
    amount: 12.5,
    asset: 'STEEM',
    memo: 'hello',
  });
  assert.equal(txOp[0], 'transfer');
  assert.equal(txOp[1].amount, '12.500 STEEM');

  const puOp = buildPowerUpOp({ from: 'alice_test', to: 'alice_test', amount: 5 });
  assert.equal(puOp[0], 'transfer_to_vesting');
  assert.equal(puOp[1].amount, '5.000 STEEM');

  const vests = spToVests(100, 0.0005);
  assert.equal(vests, 200_000);
  const pdCancelOp = buildWithdrawVestingOp({ account: 'alice_test', vestsAmount: 0 });
  assert.equal(pdCancelOp[1].vesting_shares, '0.000000 VESTS');

  const delOp = buildDelegateVestingSharesOp({
    delegator: 'alice_test',
    delegatee: 'bob_test',
    vestsAmount: 1000,
  });
  assert.equal(delOp[0], 'delegate_vesting_shares');
  assert.equal(delOp[1].vesting_shares, '1000.000000 VESTS');

  const dexBuy = buildLimitOrderCreateOp({
    owner: 'alice_test',
    orderId: 42,
    amountToSell: 2.5,
    sellAsset: 'SBD',
    minToReceive: 10,
    receiveAsset: 'STEEM',
    fillOrKill: false,
    expirationIso: '2027-01-01T00:00:00',
  });
  assert.equal(dexBuy[0], 'limit_order_create');
  assert.equal(dexBuy[1].amount_to_sell, '2.500 SBD');
  assert.equal(dexBuy[1].min_to_receive, '10.000 STEEM');

  const dexCancel = buildLimitOrderCancelOp('alice_test', 42);
  assert.equal(dexCancel[0], 'limit_order_cancel');

  const claimAct = buildClaimAccountOp('alice_test');
  assert.equal(claimAct[0], 'claim_account');
  assert.equal(claimAct[1].fee, '0.000 STEEM');

  const createAct = buildCreateClaimedAccountOp({
    creator: 'alice_test',
    newAccountName: 'charlie-99',
    keys: pubKeysA,
  });
  assert.equal(createAct[0], 'create_claimed_account');
  assert.equal(createAct[1].owner.key_auths[0][0], pubKeysA.ownerPublicKey);

  const createPaid = buildAccountCreateOp({
    creator: 'alice_test',
    newAccountName: 'charlie-99',
    fee: '3.000 STEEM',
    keys: pubKeysA,
  });
  assert.equal(createPaid[0], 'account_create');

  // Guard: passing a private WIF into account creation MUST fail
  assert.throws(() =>
    buildCreateClaimedAccountOp({
      creator: 'alice_test',
      newAccountName: 'charlie-99',
      keys: {
        ...pubKeysA,
        ownerPublicKey: wifA,
      },
    }),
  );

  console.log('Stage 7 isolated Active vault, keygen, and operation builder tests passed!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
