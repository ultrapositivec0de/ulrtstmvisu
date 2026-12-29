import {
  formatDsteemExpiration,
  generateUniqueOrderId,
  buildLimitOrderCreateOp,
  buildLimitOrderCancelOp,
  parseSteemRpcError,
} from '../src/services/steem/activeWalletService';

console.log('=== Stage 3: DEX Order Reliability & dsteem Compatibility Test ===\n');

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

// 1. formatDsteemExpiration tests
console.log('--- 1. formatDsteemExpiration Tests ---');
const exp1 = formatDsteemExpiration('2026-12-30T12:00:00Z');
assert(!exp1.endsWith('Z'), `Stripped trailing Z: "${exp1}"`);
assert(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(exp1), `Matches YYYY-MM-DDTHH:mm:ss format: "${exp1}"`);

const exp2 = formatDsteemExpiration('2026-12-30T12:00:00.000Z');
assert(!exp2.includes('.'), `No fractional seconds in output: "${exp2}"`);
assert(!exp2.endsWith('Z'), `No Z in output from millisecond ISO string: "${exp2}"`);

const exp3 = formatDsteemExpiration(new Date('2027-01-01T00:00:00Z'));
assert(exp3 === '2027-01-01T00:00:00', `Date object converted accurately: "${exp3}"`);

const expDefault = formatDsteemExpiration();
assert(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(expDefault), `Default expiration generated without Z: "${expDefault}"`);

// Verify @blazeapps/dsteem serialization compatibility:
// dsteem does: Math.floor(new Date(e + "Z").getTime() / 1e3)
const dsteemTimestamp = Math.floor(new Date(expDefault + 'Z').getTime() / 1000);
assert(Number.isFinite(dsteemTimestamp) && dsteemTimestamp > 0, `dsteem serialization succeeds without NaN: ${dsteemTimestamp}`);

// 2. generateUniqueOrderId tests
console.log('\n--- 2. generateUniqueOrderId Tests ---');
const sampleOrders = [
  { orderid: 100 },
  { orderid: 101 },
  { orderid: 102 },
];
const uid = generateUniqueOrderId(sampleOrders);
assert(uid > 0 && uid <= 2147483647, `Unique order ID is positive uint32: ${uid}`);
assert(!sampleOrders.some(o => o.orderid === uid), `Order ID does not collide with open orders`);

// Collision avoidance test: simulate current timestamp being in the existing list
const nowSec = Math.floor(Date.now() / 1000) % 2147483647;
const collisionOrders = [{ orderid: nowSec }];
const resolvedId = generateUniqueOrderId(collisionOrders);
assert(resolvedId !== nowSec, `Colliding ID ${nowSec} was incremented to ${resolvedId}`);
assert(resolvedId > 0 && resolvedId <= 2147483647, `Resolved ID is valid uint32`);

// 3. buildLimitOrderCreateOp tests
console.log('\n--- 3. buildLimitOrderCreateOp Tests ---');
const opBuy = buildLimitOrderCreateOp({
  owner: 'alice',
  orderId: 42,
  amountToSell: 5.5,
  sellAsset: 'SBD',
  minToReceive: 25.1234,
  receiveAsset: 'STEEM',
  fillOrKill: true,
  expirationIso: '2027-01-15T10:00:00Z',
});

assert(opBuy[0] === 'limit_order_create', 'Operation name is limit_order_create');
assert(opBuy[1].owner === 'alice', 'Owner is clean username');
assert(opBuy[1].orderid === 42, 'Order ID is 42');
assert(opBuy[1].amount_to_sell === '5.500 SBD', 'Amount to sell formatted to 3 decimals');
assert(opBuy[1].min_to_receive === '25.123 STEEM', 'Min to receive formatted to 3 decimals');
assert(opBuy[1].fill_or_kill === true, 'fill_or_kill flag is true');
assert(opBuy[1].expiration === '2027-01-15T10:00:00', 'Expiration serialized without Z');

// Validation error checks
let caughtSmallAmount = false;
try {
  buildLimitOrderCreateOp({
    owner: 'alice',
    orderId: 1,
    amountToSell: 0.0001,
    sellAsset: 'STEEM',
    minToReceive: 1.0,
    receiveAsset: 'SBD',
  });
} catch {
  caughtSmallAmount = true;
}
assert(caughtSmallAmount, 'Rejects amountToSell < 0.001');

let caughtSmallReceive = false;
try {
  buildLimitOrderCreateOp({
    owner: 'alice',
    orderId: 1,
    amountToSell: 1.0,
    sellAsset: 'STEEM',
    minToReceive: 0.0009,
    receiveAsset: 'SBD',
  });
} catch {
  caughtSmallReceive = true;
}
assert(caughtSmallReceive, 'Rejects minToReceive < 0.001');

let caughtSameAsset = false;
try {
  buildLimitOrderCreateOp({
    owner: 'alice',
    orderId: 1,
    amountToSell: 1.0,
    sellAsset: 'STEEM',
    minToReceive: 1.0,
    receiveAsset: 'STEEM',
  });
} catch {
  caughtSameAsset = true;
}
assert(caughtSameAsset, 'Rejects sellAsset === receiveAsset');

// 4. parseSteemRpcError tests
console.log('\n--- 4. parseSteemRpcError Tests ---');
const expiredErr = new Error('RPCError: Assert Exception: Limit order has already expired');
assert(parseSteemRpcError(expiredErr).includes('Limit order has already expired'), 'Parses expired limit order error');

const collisionErr = new Error('RPCError: Assert Exception: You may not update an existing order');
assert(parseSteemRpcError(collisionErr).includes('already exists'), 'Parses order ID collision error');

const balanceErr = new Error('Account does not have sufficient funds for transfer');
assert(parseSteemRpcError(balanceErr).includes('Insufficient balance'), 'Parses insufficient balance error');

const focErr = new Error('RPCError: Fill or kill limit order not met');
assert(parseSteemRpcError(focErr).includes('Fill-or-kill'), 'Parses fill-or-kill error');

console.log(`\n=== Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) {
  process.exit(1);
}
