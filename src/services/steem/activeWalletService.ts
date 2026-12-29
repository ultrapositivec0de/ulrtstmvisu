import { callWithFallback } from '../../lib/steem';
import { ActiveVaultService } from '../security/activeVaultService';
import { fetchGlobalVoteContext } from './voteCalculatorService';
import { fetchRcAccount, computeRegeneratedRcMana } from './rcService';

export type ActiveSignerMode = 'ACTIVE_VAULT' | 'KEYCHAIN';

export interface ActiveWalletSnapshot {
  username: string;
  steemBalance: number;
  sbdBalance: number;
  savingsSteem: number;
  savingsSbd: number;
  ownVests: number;
  delegatedOutVests: number;
  receivedVests: number;
  ownSp: number;
  effectiveSp: number;
  delegatedOutSp: number;
  receivedSp: number;
  availableSpToDelegateOrPowerDown: number;
  steemPerVest: number;
  isPoweringDown: boolean;
  vestingWithdrawRateSp: number;
  nextVestingWithdrawal: string;
  pendingClaimedAccounts: number;
  rcPct: number | null;
  accountCreationFeeSteem: string;
  accountCreationFeeNum: number;
}

export interface VestingDelegationEntry {
  id?: number;
  delegator: string;
  delegatee: string;
  vestingShares: string;
  vestingSharesNum: number;
  spAmount: number;
  minDelegationTime: string;
}

export interface DexTickerData {
  latest: number;
  lowestAsk: number;
  highestBid: number;
  percentChange: number;
  steemVolume: number;
  sbdVolume: number;
}

export interface DexOrderBookEntry {
  price: number;
  steem: number;
  sbd: number;
}

export interface DexOrderBook {
  bids: DexOrderBookEntry[];
  asks: DexOrderBookEntry[];
}

export interface DexOpenOrder {
  id: number;
  orderid: number;
  created: string;
  expiration: string;
  seller: string;
  forSale: string;
  realPrice: number;
  sellAsset: 'STEEM' | 'SBD';
  sellAmount: number;
}

export interface AccountAuthorityKeys {
  ownerPublicKey: string;
  activePublicKey: string;
  postingPublicKey: string;
  memoPublicKey: string;
}

function parseAssetNum(asset: unknown): number {
  if (typeof asset === 'number') return Number.isFinite(asset) ? asset : 0;
  if (typeof asset === 'string') {
    const n = parseFloat(asset.split(' ')[0]);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function cleanAccountName(raw: string): string {
  return (raw || '').trim().replace(/^@+/, '').toLowerCase();
}

export function formatSteemAsset(amount: number, symbol: 'STEEM' | 'SBD' | 'VESTS'): string {
  const decimals = symbol === 'VESTS' ? 6 : 3;
  const safe = Number.isFinite(amount) && amount >= 0 ? amount : 0;
  return `${safe.toFixed(decimals)} ${symbol}`;
}

export function spToVests(spAmount: number, steemPerVest: number): number {
  if (!Number.isFinite(spAmount) || spAmount <= 0 || !Number.isFinite(steemPerVest) || steemPerVest <= 0) {
    return 0;
  }
  return spAmount / steemPerVest;
}

export function isValidSteemAccountFormat(name: string): boolean {
  const clean = cleanAccountName(name);
  if (clean.length < 3 || clean.length > 16) return false;

  const segments = clean.split('.');
  for (const seg of segments) {
    if (seg.length < 3) return false;
    if (!/^[a-z][a-z0-9-]*[a-z0-9]$/.test(seg)) return false;
    if (seg.includes('--')) return false;
  }
  return true;
}

export function assertPublicStmKey(key: string, label: string): string {
  const trimmed = (key || '').trim();
  if (!trimmed.startsWith('STM') || trimmed.length < 48) {
    throw new Error(`${label} must be a valid public STM key (private WIF keys are never allowed in transactions)`);
  }
  return trimmed;
}

// --- Pure Operation Builders (reused by UI + unit tests) ---

export function buildTransferOp(params: {
  from: string;
  to: string;
  amount: number;
  asset: 'STEEM' | 'SBD';
  memo?: string;
}) {
  const from = cleanAccountName(params.from);
  const to = cleanAccountName(params.to);
  if (!from || !to) throw new Error('Sender and recipient are required');
  if (!Number.isFinite(params.amount) || params.amount <= 0) throw new Error('Transfer amount must be positive');
  return [
    'transfer',
    {
      from,
      to,
      amount: formatSteemAsset(params.amount, params.asset),
      memo: params.memo || '',
    },
  ] as const;
}

export function buildPowerUpOp(params: { from: string; to: string; amount: number }) {
  const from = cleanAccountName(params.from);
  const to = cleanAccountName(params.to || params.from);
  if (!from || !to) throw new Error('Account names are required');
  if (!Number.isFinite(params.amount) || params.amount <= 0) throw new Error('Power Up amount must be positive');
  return [
    'transfer_to_vesting',
    {
      from,
      to,
      amount: formatSteemAsset(params.amount, 'STEEM'),
    },
  ] as const;
}

export function buildWithdrawVestingOp(params: { account: string; vestsAmount: number }) {
  const account = cleanAccountName(params.account);
  if (!account) throw new Error('Account is required');
  if (!Number.isFinite(params.vestsAmount) || params.vestsAmount < 0) {
    throw new Error('VESTS amount must be 0 or greater');
  }
  return [
    'withdraw_vesting',
    {
      account,
      vesting_shares: formatSteemAsset(params.vestsAmount, 'VESTS'),
    },
  ] as const;
}

export function buildDelegateVestingSharesOp(params: {
  delegator: string;
  delegatee: string;
  vestsAmount: number;
}) {
  const delegator = cleanAccountName(params.delegator);
  const delegatee = cleanAccountName(params.delegatee);
  if (!delegator || !delegatee || delegator === delegatee) {
    throw new Error('Valid distinct delegator and delegatee are required');
  }
  if (!Number.isFinite(params.vestsAmount) || params.vestsAmount < 0) {
    throw new Error('Delegation VESTS amount must be 0 or greater');
  }
  return [
    'delegate_vesting_shares',
    {
      delegator,
      delegatee,
      vesting_shares: formatSteemAsset(params.vestsAmount, 'VESTS'),
    },
  ] as const;
}

/**
 * Formats expiration timestamp specifically for @blazeapps/dsteem (v0.12.2) serialization.
 * dsteem's serializer appends 'Z' when parsing:
 *   Ct = (t, e) => { t.writeUint32(Math.floor(new Date(e + "Z").getTime() / 1e3)); }
 * Passing an ISO string with 'Z' results in '...ZZ' -> NaN -> 0 -> "Limit order has already expired".
 * This helper returns an exact UTC string in 'YYYY-MM-DDTHH:mm:ss' format without trailing 'Z'.
 */
export function formatDsteemExpiration(dateOrIso?: string | Date | number, defaultOffsetSec = 86400 * 28): string {
  let d: Date;
  if (!dateOrIso) {
    d = new Date(Date.now() + defaultOffsetSec * 1000);
  } else if (typeof dateOrIso === 'number') {
    const ms = dateOrIso < 1e11 ? dateOrIso * 1000 : dateOrIso;
    d = new Date(ms);
  } else if (dateOrIso instanceof Date) {
    d = dateOrIso;
  } else {
    const raw = String(dateOrIso).trim();
    const clean = raw.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(raw) ? raw : `${raw}Z`;
    d = new Date(clean);
    if (isNaN(d.getTime())) {
      d = new Date(Date.now() + defaultOffsetSec * 1000);
    }
  }
  // Ensure the date is at least 60 seconds into the future (safe against minor clock drift)
  if (d.getTime() <= Date.now() + 60000) {
    d = new Date(Date.now() + defaultOffsetSec * 1000);
  }
  return d.toISOString().replace(/\.\d{3}Z$/, '').replace(/Z$/, '');
}

/**
 * Generates a unique 32-bit positive integer order ID (uint32) avoiding collision with active open orders.
 */
export function generateUniqueOrderId(existingOrders?: Array<{ orderid: number }>): number {
  const existingSet = new Set((existingOrders || []).map((o) => o.orderid));
  let candidate = Math.floor(Date.now() / 1000) % 2147483647;
  if (candidate <= 0) candidate = 1;
  while (existingSet.has(candidate)) {
    candidate = (candidate + 1) % 2147483647;
    if (candidate === 0) candidate = 1;
  }
  return candidate;
}

export function buildLimitOrderCreateOp(params: {
  owner: string;
  orderId: number;
  amountToSell: number;
  sellAsset: 'STEEM' | 'SBD';
  minToReceive: number;
  receiveAsset: 'STEEM' | 'SBD';
  fillOrKill?: boolean;
  expirationIso?: string | Date | number;
}) {
  const owner = cleanAccountName(params.owner);
  if (!owner) throw new Error('Owner is required');
  if (params.sellAsset === params.receiveAsset) throw new Error('Sell and receive assets must differ');
  if (!Number.isFinite(params.amountToSell) || params.amountToSell < 0.001) {
    throw new Error('Amount to sell must be at least 0.001');
  }
  if (!Number.isFinite(params.minToReceive) || params.minToReceive < 0.001) {
    throw new Error('Minimum to receive must be at least 0.001');
  }

  const rawId = Math.floor(Math.abs(params.orderId));
  const orderid = rawId > 0 && rawId <= 2147483647 ? rawId : (Math.floor(Date.now() / 1000) % 2147483647 || 1);
  const expiration = formatDsteemExpiration(params.expirationIso);

  return [
    'limit_order_create',
    {
      owner,
      orderid,
      amount_to_sell: formatSteemAsset(params.amountToSell, params.sellAsset),
      min_to_receive: formatSteemAsset(params.minToReceive, params.receiveAsset),
      fill_or_kill: Boolean(params.fillOrKill),
      expiration,
    },
  ] as const;
}

export function buildLimitOrderCancelOp(owner: string, orderId: number) {
  const cleanOwner = cleanAccountName(owner);
  if (!cleanOwner) throw new Error('Owner is required');
  return [
    'limit_order_cancel',
    {
      owner: cleanOwner,
      orderid: Math.floor(orderId),
    },
  ] as const;
}

export function buildClaimAccountOp(creator: string, fee = '0.000 STEEM') {
  const cleanCreator = cleanAccountName(creator);
  if (!cleanCreator) throw new Error('Creator account is required');
  return [
    'claim_account',
    {
      creator: cleanCreator,
      fee,
      extensions: [],
    },
  ] as const;
}

export function buildCreateClaimedAccountOp(params: {
  creator: string;
  newAccountName: string;
  keys: AccountAuthorityKeys;
  jsonMetadata?: string;
}) {
  const creator = cleanAccountName(params.creator);
  const newAccount = cleanAccountName(params.newAccountName);
  if (!creator) throw new Error('Creator account is required');
  if (!isValidSteemAccountFormat(newAccount)) throw new Error('Invalid Steem account name format');

  const ownerKey = assertPublicStmKey(params.keys.ownerPublicKey, 'Owner key');
  const activeKey = assertPublicStmKey(params.keys.activePublicKey, 'Active key');
  const postingKey = assertPublicStmKey(params.keys.postingPublicKey, 'Posting key');
  const memoKey = assertPublicStmKey(params.keys.memoPublicKey, 'Memo key');

  return [
    'create_claimed_account',
    {
      creator,
      new_account_name: newAccount,
      owner: { weight_threshold: 1, account_auths: [], key_auths: [[ownerKey, 1]] },
      active: { weight_threshold: 1, account_auths: [], key_auths: [[activeKey, 1]] },
      posting: { weight_threshold: 1, account_auths: [], key_auths: [[postingKey, 1]] },
      memo_key: memoKey,
      json_metadata: params.jsonMetadata || '{}',
      extensions: [],
    },
  ] as const;
}

export function buildAccountCreateOp(params: {
  creator: string;
  newAccountName: string;
  fee: string;
  keys: AccountAuthorityKeys;
  jsonMetadata?: string;
}) {
  const creator = cleanAccountName(params.creator);
  const newAccount = cleanAccountName(params.newAccountName);
  if (!creator) throw new Error('Creator account is required');
  if (!isValidSteemAccountFormat(newAccount)) throw new Error('Invalid Steem account name format');

  const ownerKey = assertPublicStmKey(params.keys.ownerPublicKey, 'Owner key');
  const activeKey = assertPublicStmKey(params.keys.activePublicKey, 'Active key');
  const postingKey = assertPublicStmKey(params.keys.postingPublicKey, 'Posting key');
  const memoKey = assertPublicStmKey(params.keys.memoPublicKey, 'Memo key');

  return [
    'account_create',
    {
      fee: params.fee,
      creator,
      new_account_name: newAccount,
      owner: { weight_threshold: 1, account_auths: [], key_auths: [[ownerKey, 1]] },
      active: { weight_threshold: 1, account_auths: [], key_auths: [[activeKey, 1]] },
      posting: { weight_threshold: 1, account_auths: [], key_auths: [[postingKey, 1]] },
      memo_key: memoKey,
      json_metadata: params.jsonMetadata || '{}',
    },
  ] as const;
}

// --- RPC Queries & Signed Broadcasts ---

export async function fetchActiveWalletSnapshot(username: string): Promise<ActiveWalletSnapshot> {
  const clean = cleanAccountName(username);
  if (!clean) throw new Error('Account username is required');

  const [accountsRes, globalCtx, rcRaw, chainProps] = await Promise.all([
    callWithFallback('condenser_api.get_accounts', [[clean]], 15000, { preferActiveNode: true }),
    fetchGlobalVoteContext(true).catch(() => null),
    fetchRcAccount(clean, true).catch(() => null),
    callWithFallback('condenser_api.get_chain_properties', [], 12000, { preferActiveNode: true }).catch(() => null),
  ]);

  const acc = Array.isArray(accountsRes) ? accountsRes[0] : null;
  if (!acc || !acc.name) throw new Error(`Account @${clean} not found`);

  const steemPerVest = globalCtx?.steemPerVest || 0;
  const ownVests = parseAssetNum(acc.vesting_shares);
  const delegatedOutVests = parseAssetNum(acc.delegated_vesting_shares);
  const receivedVests = parseAssetNum(acc.received_vesting_shares);

  const ownSp = ownVests * steemPerVest;
  const delegatedOutSp = delegatedOutVests * steemPerVest;
  const receivedSp = receivedVests * steemPerVest;
  const effectiveSp = Math.max(0, ownSp + receivedSp - delegatedOutSp);
  const availableSpToDelegateOrPowerDown = Math.max(0, ownSp - delegatedOutSp);

  const withdrawRateVests = parseAssetNum(acc.vesting_withdraw_rate);
  const nextVestingRaw = typeof acc.next_vesting_withdrawal === 'string' ? acc.next_vesting_withdrawal : '';
  const hasNext = Boolean(nextVestingRaw && !nextVestingRaw.startsWith('1969-') && !nextVestingRaw.startsWith('1970-'));

  const feeStr = typeof chainProps?.account_creation_fee === 'string' ? chainProps.account_creation_fee : '3.000 STEEM';

  return {
    username: cleanAccountName(acc.name),
    steemBalance: parseAssetNum(acc.balance),
    sbdBalance: parseAssetNum(acc.sbd_balance),
    savingsSteem: parseAssetNum(acc.savings_balance),
    savingsSbd: parseAssetNum(acc.savings_sbd_balance),
    ownVests,
    delegatedOutVests,
    receivedVests,
    ownSp,
    effectiveSp,
    delegatedOutSp,
    receivedSp,
    availableSpToDelegateOrPowerDown,
    steemPerVest,
    isPoweringDown: withdrawRateVests > 0 && hasNext,
    vestingWithdrawRateSp: withdrawRateVests * steemPerVest,
    nextVestingWithdrawal: hasNext ? nextVestingRaw : '',
    pendingClaimedAccounts: Math.max(0, Number(acc.pending_claimed_accounts) || 0),
    rcPct: rcRaw ? computeRegeneratedRcMana(rcRaw).currentRcPct : null,
    accountCreationFeeSteem: feeStr,
    accountCreationFeeNum: parseAssetNum(feeStr),
  };
}

export async function checkAccountExists(username: string): Promise<boolean> {
  const clean = cleanAccountName(username);
  if (!isValidSteemAccountFormat(clean)) return false;
  try {
    const res = await callWithFallback('condenser_api.get_accounts', [[clean]], 10000, {
      preferActiveNode: true,
    });
    return Array.isArray(res) && res.length > 0 && cleanAccountName(res[0]?.name) === clean;
  } catch {
    return false;
  }
}

export async function fetchVestingDelegations(
  delegator: string,
  steemPerVest: number,
  limit = 50,
): Promise<VestingDelegationEntry[]> {
  const clean = cleanAccountName(delegator);
  if (!clean) return [];
  const res = await callWithFallback('condenser_api.get_vesting_delegations', [clean, '', limit], 12000, {
    preferActiveNode: true,
  });
  if (!Array.isArray(res)) return [];
  return res.map((row: any) => {
    const vests = parseAssetNum(row.vesting_shares);
    return {
      id: row.id,
      delegator: cleanAccountName(row.delegator),
      delegatee: cleanAccountName(row.delegatee),
      vestingShares: String(row.vesting_shares || '0.000000 VESTS'),
      vestingSharesNum: vests,
      spAmount: vests * steemPerVest,
      minDelegationTime: String(row.min_delegation_time || ''),
    };
  });
}

export async function fetchDexTicker(): Promise<DexTickerData> {
  const res = await callWithFallback('condenser_api.get_ticker', [], 12000, { preferActiveNode: true });
  return {
    latest: Number(res?.latest) || 0,
    lowestAsk: Number(res?.lowest_ask) || 0,
    highestBid: Number(res?.highest_bid) || 0,
    percentChange: Number(res?.percent_change) || 0,
    steemVolume: parseAssetNum(res?.steem_volume),
    sbdVolume: parseAssetNum(res?.sbd_volume),
  };
}

export async function fetchDexOrderBook(limit = 15): Promise<DexOrderBook> {
  const res = await callWithFallback('condenser_api.get_order_book', [limit], 12000, { preferActiveNode: true });
  const mapRow = (row: any): DexOrderBookEntry => ({
    price: Number(row?.real_price) || 0,
    steem: (Number(row?.steem) || 0) / 1000,
    sbd: (Number(row?.sbd) || 0) / 1000,
  });
  return {
    bids: Array.isArray(res?.bids) ? res.bids.map(mapRow) : [],
    asks: Array.isArray(res?.asks) ? res.asks.map(mapRow) : [],
  };
}

export async function fetchDexOpenOrders(username: string): Promise<DexOpenOrder[]> {
  const clean = cleanAccountName(username);
  if (!clean) return [];
  const res = await callWithFallback('condenser_api.get_open_orders', [clean], 12000, { preferActiveNode: true });
  if (!Array.isArray(res)) return [];
  return res.map((row: any) => {
    const rawSale = String(row?.sell_price?.base || '0.000 STEEM');
    const isSbd = rawSale.endsWith('SBD');
    return {
      id: Number(row.id) || 0,
      orderid: Number(row.orderid) || 0,
      created: String(row.created || ''),
      expiration: String(row.expiration || ''),
      seller: cleanAccountName(row.seller),
      forSale: rawSale,
      realPrice: Number(row.real_price) || 0,
      sellAsset: isSbd ? 'SBD' : 'STEEM',
      sellAmount: (Number(row.for_sale) || 0) / 1000,
    };
  });
}

export function isSteemKeychainAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const kc = (window as any).steem_keychain;
  return Boolean(kc && typeof kc.requestBroadcast === 'function');
}

export async function broadcastOperationsWithKeychain(account: string, operations: any[]): Promise<any> {
  const cleanAccount = cleanAccountName(account);
  if (!cleanAccount) throw new Error('Account username is required');
  if (!isSteemKeychainAvailable()) {
    throw new Error('Steem Keychain extension not found');
  }
  return new Promise((resolve, reject) => {
    (window as any).steem_keychain.requestBroadcast(cleanAccount, operations, 'Active', (res: any) => {
      if (res?.success) {
        resolve(res);
      } else {
        reject(new Error(res?.message || res?.error || 'Steem Keychain Active broadcast failed'));
      }
    });
  });
}

async function broadcastActiveOperations(
  account: string,
  operations: any[],
  signerMode: ActiveSignerMode = 'ACTIVE_VAULT',
) {
  if (signerMode === 'KEYCHAIN') {
    return broadcastOperationsWithKeychain(account, operations);
  }
  return ActiveVaultService.broadcastWithActiveKey(account, operations);
}

export async function broadcastTransfer(
  params: {
    from: string;
    to: string;
    amount: number;
    asset: 'STEEM' | 'SBD';
    memo?: string;
    signerMode?: ActiveSignerMode;
  },
  signerMode: ActiveSignerMode = 'ACTIVE_VAULT',
) {
  const mode = params.signerMode ?? signerMode;
  return broadcastActiveOperations(params.from, [buildTransferOp(params)], mode);
}

export async function broadcastPowerUp(
  params: { from: string; to: string; amount: number; signerMode?: ActiveSignerMode },
  signerMode: ActiveSignerMode = 'ACTIVE_VAULT',
) {
  const mode = params.signerMode ?? signerMode;
  return broadcastActiveOperations(params.from, [buildPowerUpOp(params)], mode);
}

export async function broadcastPowerDown(
  account: string,
  vestsAmount: number,
  signerMode: ActiveSignerMode = 'ACTIVE_VAULT',
) {
  return broadcastActiveOperations(account, [buildWithdrawVestingOp({ account, vestsAmount })], signerMode);
}

export async function broadcastDelegateSp(
  params: {
    delegator: string;
    delegatee: string;
    vestsAmount: number;
    signerMode?: ActiveSignerMode;
  },
  signerMode: ActiveSignerMode = 'ACTIVE_VAULT',
) {
  const mode = params.signerMode ?? signerMode;
  return broadcastActiveOperations(params.delegator, [buildDelegateVestingSharesOp(params)], mode);
}

export async function broadcastLimitOrderCreate(
  params: Parameters<typeof buildLimitOrderCreateOp>[0] & { signerMode?: ActiveSignerMode },
  signerMode: ActiveSignerMode = 'ACTIVE_VAULT',
) {
  const mode = params.signerMode ?? signerMode;
  return broadcastActiveOperations(params.owner, [buildLimitOrderCreateOp(params)], mode);
}

export async function broadcastLimitOrderCancel(
  owner: string,
  orderId: number,
  signerMode: ActiveSignerMode = 'ACTIVE_VAULT',
) {
  return broadcastActiveOperations(owner, [buildLimitOrderCancelOp(owner, orderId)], signerMode);
}

export async function broadcastClaimAccount(
  creator: string,
  fee = '0.000 STEEM',
  signerMode: ActiveSignerMode = 'ACTIVE_VAULT',
) {
  return broadcastActiveOperations(creator, [buildClaimAccountOp(creator, fee)], signerMode);
}

export async function broadcastCreateClaimedAccount(
  params: Parameters<typeof buildCreateClaimedAccountOp>[0] & { signerMode?: ActiveSignerMode },
  signerMode: ActiveSignerMode = 'ACTIVE_VAULT',
) {
  const mode = params.signerMode ?? signerMode;
  return broadcastActiveOperations(params.creator, [buildCreateClaimedAccountOp(params)], mode);
}

export async function broadcastAccountCreate(
  params: Parameters<typeof buildAccountCreateOp>[0] & { signerMode?: ActiveSignerMode },
  signerMode: ActiveSignerMode = 'ACTIVE_VAULT',
) {
  const mode = params.signerMode ?? signerMode;
  return broadcastActiveOperations(params.creator, [buildAccountCreateOp(params)], mode);
}

/**
 * Parses and cleans Steem JSON-RPC / dsteem error messages into user-friendly text.
 */
export function parseSteemRpcError(err: unknown, fallback = 'Operation failed'): string {
  if (!err) return fallback;
  const rawMsg = err instanceof Error ? err.message : typeof err === 'string' ? err : JSON.stringify(err);
  if (!rawMsg) return fallback;

  if (rawMsg.includes('Limit order has already expired')) {
    return 'Limit order has already expired. Please verify your device clock and try again.';
  }
  if (rawMsg.includes('You may not update an existing order') || rawMsg.includes('orderid already exists')) {
    return 'An order with this ID already exists. Please refresh and try again.';
  }
  if (
    rawMsg.includes('Account does not have sufficient funds') ||
    rawMsg.includes('Insufficient balance') ||
    rawMsg.includes('balance < amount')
  ) {
    return 'Insufficient balance to place this order.';
  }
  if (rawMsg.includes('Fill or kill') || rawMsg.includes('fill_or_kill')) {
    return 'Fill-or-kill order could not be matched immediately at the requested price.';
  }
  if (rawMsg.includes('Assert Exception:')) {
    const match = rawMsg.match(/Assert Exception:\s*([^:\n]+)/);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return rawMsg
    .replace(/^Error:\s*/i, '')
    .replace(/^RPCError:\s*/i, '')
    .trim() || fallback;
}

