import assert from 'node:assert/strict';
import {
  useReaderProfileStore,
  EMPTY_PROFILE_CACHE_ENTRY,
} from '../src/store/readerProfileStore';
import {
  getProfileCacheEntry,
  getAllProfileCacheEntries,
  clearProfileCacheDb,
} from '../src/services/profileCacheDb';
import {
  getCacheBreakdown,
  clearSelectedCacheCategories,
  type CacheClearSelection,
} from '../src/services/cacheManagerService';
import {
  isSteemKeychainAvailable,
  broadcastTransfer,
  broadcastPowerUp,
  broadcastPowerDown,
  broadcastDelegateSp,
  broadcastLimitOrderCreate,
  broadcastClaimAccount,
} from '../src/services/steem/activeWalletService';

async function main() {
  // 1. Persistent Profile Store & IndexedDB / Memory Fallback Cache
  await clearProfileCacheDb();

  const store = useReaderProfileStore.getState();
  store.setTargetUsername('@Alice_Reader');
  assert.equal(useReaderProfileStore.getState().targetUsername, 'alice_reader');

  store.setActiveTab('posts');
  store.setFollowSubTab('following');
  assert.equal(useReaderProfileStore.getState().activeTab, 'posts');
  assert.equal(useReaderProfileStore.getState().followSubTab, 'following');

  store.setUserCache('alice_reader', {
    ...EMPTY_PROFILE_CACHE_ENTRY,
    profile: {
      username: 'alice_reader',
      name: 'Alice Reader',
      about: 'Steem writer',
      location: 'Earth',
      website: '',
      profileImage: '',
      coverImage: '',
      reputation: 65,
      created: '2020-01-01T00:00:00',
      postCount: 42,
      followersCount: 100,
      followingCount: 15,
      ownSp: 500,
      delegatedOutSp: 0,
      receivedSp: 100,
      effectiveSp: 600,
      votingPowerPct: 98,
      rcPct: 99,
      rewardSteem: '0.000 STEEM',
      rewardSbd: '0.000 SBD',
      rewardVests: '0.000000 VESTS',
      rewardVestingSteem: '0.000 STEEM',
      rewardSteemNum: 0,
      rewardSbdNum: 0,
      rewardVestingSteemNum: 0,
      hasClaimableRewards: false,
      steemBalance: '10.000 STEEM',
      steemBalanceNum: 10,
      sbdBalance: '2.000 SBD',
      sbdBalanceNum: 2,
      savingsSteemBalance: '0.000 STEEM',
      savingsSteemBalanceNum: 0,
      savingsSbdBalance: '0.000 SBD',
      savingsSbdBalanceNum: 0,
      pendingClaimedAccounts: 1,
      isPoweringDown: false,
      vestingWithdrawRateSp: 0,
      nextVestingWithdrawal: '',
    },
    loadedTabs: { profile: true, posts: true },
    lastFetchedAt: Date.now(),
  });

  // Allow microtask/DB save to settle
  await new Promise((r) => setTimeout(r, 20));
  const savedRec = await getProfileCacheEntry('alice_reader');
  assert.ok(savedRec, 'Profile entry should be saved in profileCacheDb');
  assert.equal(savedRec.entry.profile?.name, 'Alice Reader');

  // Simulate fresh reload in memory before hydration completes
  useReaderProfileStore.setState({
    cacheOrder: [],
    cacheByUser: {},
    isHydrated: false,
  });
  await useReaderProfileStore.getState().hydrateFromDb();

  const rehydrated = useReaderProfileStore.getState();
  assert.equal(rehydrated.isHydrated, true);
  assert.equal(rehydrated.cacheByUser['alice_reader']?.profile?.name, 'Alice Reader');
  assert.equal(rehydrated.cacheByUser['alice_reader']?.profile?.steemBalanceNum, 10);

  // 2. Cache Manager Profile Category Isolation
  const breakdownBefore = await getCacheBreakdown();
  assert.ok(breakdownBefore.profileCache.count >= 1, 'Breakdown should report cached profiles');
  assert.ok(breakdownBefore.profileCache.bytes > 0, 'Breakdown should report non-zero profile bytes');

  const onlyProfileClear: CacheClearSelection = {
    feedCache: false,
    profileCache: true,
    curationAndInbox: false,
    pinnedPosts: false,
    imageBlobs: false,
    alsoRemoveImageLinks: false,
    stockAndSw: false,
    nativeAndLinux: false,
  };
  const clearResult = await clearSelectedCacheCategories(onlyProfileClear);
  assert.ok(clearResult.clearedCategories.includes('profileCache'));

  const entriesAfterClear = await getAllProfileCacheEntries();
  assert.equal(entriesAfterClear.length, 0);
  assert.equal(useReaderProfileStore.getState().targetUsername, null);
  assert.deepEqual(useReaderProfileStore.getState().cacheByUser, {});

  // 3. Keychain Active Signing inside Hidden Wallet Service
  const prevWindow = (globalThis as any).window;
  try {
    (globalThis as any).window = undefined;
    assert.equal(isSteemKeychainAvailable(), false);
    await assert.rejects(
      () =>
        broadcastTransfer(
          { from: 'alice', to: 'bob', amount: 1, asset: 'STEEM' },
          'KEYCHAIN',
        ),
      /Steem Keychain extension not found/,
    );

    const broadcastLog: Array<{ account: string; ops: any[]; authority: string }> = [];
    (globalThis as any).window = {
      steem_keychain: {
        requestBroadcast(account: string, ops: any[], authority: string, cb: (res: any) => void) {
          broadcastLog.push({ account, ops, authority });
          cb({ success: true, result: { id: 'tx_mock_123' } });
        },
      },
    };

    assert.equal(isSteemKeychainAvailable(), true);

    await broadcastTransfer(
      { from: '@Alice', to: '@Bob', amount: 5.25, asset: 'SBD', memo: 'hi' },
      'KEYCHAIN',
    );
    await broadcastPowerUp({ from: 'alice', to: 'alice', amount: 10 }, 'KEYCHAIN');
    await broadcastPowerDown('alice', 2500, 'KEYCHAIN');
    await broadcastDelegateSp({ delegator: 'alice', delegatee: 'bob', vestsAmount: 500 }, 'KEYCHAIN');
    await broadcastLimitOrderCreate(
      {
        owner: 'alice',
        orderId: 99,
        amountToSell: 2,
        sellAsset: 'SBD',
        minToReceive: 8,
        receiveAsset: 'STEEM',
        fillOrKill: false,
        expirationIso: '2027-01-01T00:00:00',
      },
      'KEYCHAIN',
    );
    await broadcastClaimAccount('alice', '0.000 STEEM', 'KEYCHAIN');

    assert.equal(broadcastLog.length, 6);
    for (const call of broadcastLog) {
      assert.equal(call.account, 'alice');
      assert.equal(call.authority, 'Active', 'All wallet operations must use Active authority');
    }
    assert.equal(broadcastLog[0].ops[0][0], 'transfer');
    assert.equal(broadcastLog[0].ops[0][1].amount, '5.250 SBD');
    assert.equal(broadcastLog[1].ops[0][0], 'transfer_to_vesting');
    assert.equal(broadcastLog[2].ops[0][0], 'withdraw_vesting');
    assert.equal(broadcastLog[3].ops[0][0], 'delegate_vesting_shares');
    assert.equal(broadcastLog[4].ops[0][0], 'limit_order_create');
    assert.equal(broadcastLog[5].ops[0][0], 'claim_account');

    // Rejection handling
    (globalThis as any).window.steem_keychain.requestBroadcast = (
      _acc: string,
      _ops: any[],
      _auth: string,
      cb: (res: any) => void,
    ) => {
      cb({ success: false, message: 'User rejected signature' });
    };
    await assert.rejects(
      () => broadcastTransfer({ from: 'alice', to: 'bob', amount: 1, asset: 'STEEM' }, 'KEYCHAIN'),
      /User rejected signature/,
    );
  } finally {
    (globalThis as any).window = prevWindow;
  }

  console.log('Profile persistence, cache isolation, and Keychain Active wallet tests passed!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
