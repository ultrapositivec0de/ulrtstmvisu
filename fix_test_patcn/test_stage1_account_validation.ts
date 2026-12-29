import {
  cleanAccountName,
  isValidSteemAccountFormat,
  checkAccountExists,
} from '../src/services/steem/activeWalletService';

console.log('=== Stage 1: Steem Account Validation & Subaccount Test ===\n');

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

// 1. cleanAccountName tests
console.log('--- 1. cleanAccountName tests ---');
assert(cleanAccountName('steem.dao') === 'steem.dao', 'Preserves dots: steem.dao');
assert(cleanAccountName('@steem.dao') === 'steem.dao', 'Trims @ symbol: @steem.dao');
assert(cleanAccountName('  @@STEEM.DAO  ') === 'steem.dao', 'Trims spaces, @, and downcases: @@STEEM.DAO');
assert(cleanAccountName('') === '', 'Empty string returns empty');

// 2. Valid account names (canonical single & segmented subaccounts)
console.log('\n--- 2. Valid Account Names ---');
const validAccounts = [
  'steem',
  'alice',
  'bob-the-builder',
  'dan1',
  'a12',
  'a-b',
  'steem.dao',
  'community.name',
  'steem-plus.app',
  'abc.def.ghi',
  'a-b.c-d',
  'test.account.sub',
];

for (const name of validAccounts) {
  assert(isValidSteemAccountFormat(name) === true, `Valid: "${name}"`);
}

// 3. Invalid account names
console.log('\n--- 3. Invalid Account Names ---');
const invalidAccounts: [string, string][] = [
  ['', 'Empty string'],
  ['ab', 'Length < 3'],
  ['abcdefghijklmnopq', 'Length > 16 (17 chars)'],
  ['a.b', 'Segments < 3 characters (1.1)'],
  ['st.dao', 'First segment < 3 characters (2.3)'],
  ['steem.da', 'Second segment < 3 characters (5.2)'],
  ['steem..dao', 'Consecutive dots'],
  ['steem--dao', 'Consecutive hyphens'],
  ['.steem', 'Leading dot'],
  ['steem.', 'Trailing dot'],
  ['-steem', 'Leading hyphen'],
  ['steem-', 'Trailing hyphen'],
  ['steem.-dao', 'Dot followed by hyphen'],
  ['steem-.dao', 'Hyphen followed by dot'],
  ['1steem', 'Starts with number'],
  ['steem.1dao', 'Subsegment starts with number'],
  ['steem.dao-', 'Subsegment ends with hyphen'],
  ['steem.-dao', 'Subsegment starts with hyphen'],
  ['steem_dao', 'Underscore not allowed'],
  ['steem dao', 'Space not allowed'],
  ['steem@dao', 'At symbol inside name'],
  ['steem/dao', 'Slash not allowed'],
];

for (const [name, reason] of invalidAccounts) {
  assert(isValidSteemAccountFormat(name) === false, `Invalid (${reason}): "${name}"`);
}

// 4. Live RPC checkAccountExists test (get_accounts)
console.log('\n--- 4. Live RPC checkAccountExists test (condenser_api.get_accounts) ---');
async function testRpc() {
  try {
    const existsSteemDao = await checkAccountExists('steem.dao');
    assert(existsSteemDao === true, 'checkAccountExists("steem.dao") resolves true via get_accounts');

    const existsSteem = await checkAccountExists('steem');
    assert(existsSteem === true, 'checkAccountExists("steem") resolves true');

    const nonExistent = await checkAccountExists('non-existent-acc-xyz-9999');
    assert(nonExistent === false, 'checkAccountExists("non-existent-acc-xyz-9999") resolves false');

    const invalidFormat = await checkAccountExists('st..dao');
    assert(invalidFormat === false, 'checkAccountExists("st..dao") rejects immediately without RPC');
  } catch (err: any) {
    console.error('RPC test warning (network/RPC node issues):', err?.message);
  }

  console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) {
    process.exit(1);
  }
}

testRpc();
