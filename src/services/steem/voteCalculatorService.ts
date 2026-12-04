import { callWithFallback } from '../../lib/steem';

export const STEEM_VOTING_MANA_REGEN_SECONDS = 432_000; // 5 days (20% per 24h)
const GLOBAL_CACHE_TTL_MS = 60_000;
const ACCOUNT_CACHE_TTL_MS = 45_000;

interface RewardFundData {
  rewardBalanceSteem: number;
  recentClaims: number;
}

interface GlobalChainVoteContext {
  rewardFund: RewardFundData;
  steemPriceUsd: number;
  steemPerVest: number;
  fetchedAt: number;
}

interface AccountVoteContext {
  account: string;
  effectiveVests: number;
  effectiveSp: number;
  currentMana: number;
  maxMana: number;
  votingPowerPct: number;
  fetchedAt: number;
}

export interface UpvoteValueEstimate {
  account: string;
  weight: number;
  usdValue: number;
  steemValue: number;
  votingPowerPct: number;
  effectiveSp: number;
  steemPriceUsd: number;
}

let cachedGlobalCtx: GlobalChainVoteContext | null = null;
let inflightGlobalCtx: Promise<GlobalChainVoteContext | null> | null = null;

const accountVoteCache = new Map<string, AccountVoteContext>();
const inflightAccountRequests = new Map<string, Promise<AccountVoteContext | null>>();

function parseAssetAmount(asset: unknown): number {
  if (typeof asset === 'number') return asset;
  if (typeof asset === 'string') {
    const num = parseFloat(asset.split(' ')[0]);
    return Number.isFinite(num) ? num : 0;
  }
  return 0;
}

export async function fetchGlobalVoteContext(forceRefresh = false): Promise<GlobalChainVoteContext | null> {
  if (!forceRefresh && cachedGlobalCtx && Date.now() - cachedGlobalCtx.fetchedAt < GLOBAL_CACHE_TTL_MS) {
    return cachedGlobalCtx;
  }
  if (inflightGlobalCtx) return inflightGlobalCtx;

  inflightGlobalCtx = (async () => {
    try {
      const [rewardFundRaw, medianPriceRaw, dgpRaw] = await Promise.all([
        callWithFallback('condenser_api.get_reward_fund', ['post'], 12000, { preferActiveNode: true, retries: 1 }),
        callWithFallback('condenser_api.get_current_median_history_price', [], 12000, { preferActiveNode: true, retries: 1 }),
        callWithFallback('condenser_api.get_dynamic_global_properties', [], 12000, { preferActiveNode: true, retries: 1 }),
      ]);

      const rewardBalanceSteem = parseAssetAmount(rewardFundRaw?.reward_balance);
      const recentClaims = Number(rewardFundRaw?.recent_claims) || 0;

      const basePrice = parseAssetAmount(medianPriceRaw?.base);
      const quotePrice = parseAssetAmount(medianPriceRaw?.quote);
      const steemPriceUsd = quotePrice > 0 ? basePrice / quotePrice : 0;

      const totalVestingFund = parseAssetAmount(dgpRaw?.total_vesting_fund_steem);
      const totalVestingShares = parseAssetAmount(dgpRaw?.total_vesting_shares);
      const steemPerVest = totalVestingShares > 0 ? totalVestingFund / totalVestingShares : 0;

      if (recentClaims <= 0 || rewardBalanceSteem <= 0) return null;

      cachedGlobalCtx = {
        rewardFund: { rewardBalanceSteem, recentClaims },
        steemPriceUsd,
        steemPerVest,
        fetchedAt: Date.now(),
      };
      return cachedGlobalCtx;
    } catch (err) {
      console.warn('[voteCalculatorService] Failed to load global chain parameters:', err);
      return null;
    } finally {
      inflightGlobalCtx = null;
    }
  })();

  return inflightGlobalCtx;
}

export async function fetchAccountVoteContext(
  account: string,
  steemPerVest: number,
  forceRefresh = false
): Promise<AccountVoteContext | null> {
  const cleanAccount = account.trim().replace(/^@/, '').toLowerCase();
  if (!cleanAccount) return null;

  const cached = accountVoteCache.get(cleanAccount);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < ACCOUNT_CACHE_TTL_MS) {
    return cached;
  }

  const inflight = inflightAccountRequests.get(cleanAccount);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const accounts = await callWithFallback(
        'condenser_api.get_accounts',
        [[cleanAccount]],
        12000,
        { preferActiveNode: true, retries: 1 }
      );
      const acc = Array.isArray(accounts) ? accounts[0] : null;
      if (!acc) return null;

      const ownVests = parseAssetAmount(acc.vesting_shares);
      const receivedVests = parseAssetAmount(acc.received_vesting_shares);
      const delegatedVests = parseAssetAmount(acc.delegated_vesting_shares);
      const effectiveVests = Math.max(0, ownVests + receivedVests - delegatedVests);
      const maxMana = effectiveVests * 1_000_000;

      let currentMana = maxMana;
      if (acc.voting_manabar && maxMana > 0) {
        const rawMana = Number(acc.voting_manabar.current_mana) || 0;
        const lastUpdate = Number(acc.voting_manabar.last_update_time) || Math.floor(Date.now() / 1000);
        const elapsed = Math.max(0, Math.floor(Date.now() / 1000) - lastUpdate);
        const regen = (maxMana * elapsed) / STEEM_VOTING_MANA_REGEN_SECONDS;
        currentMana = Math.min(maxMana, rawMana + regen);
      } else if (typeof acc.voting_power === 'number' && maxMana > 0) {
        currentMana = maxMana * Math.min(1, Math.max(0, acc.voting_power / 10000));
      }

      const votingPowerPct = maxMana > 0 ? Math.min(100, Math.max(0, (currentMana / maxMana) * 100)) : 0;
      const effectiveSp = effectiveVests * steemPerVest;

      const entry: AccountVoteContext = {
        account: cleanAccount,
        effectiveVests,
        effectiveSp,
        currentMana,
        maxMana,
        votingPowerPct,
        fetchedAt: Date.now(),
      };
      accountVoteCache.set(cleanAccount, entry);
      return entry;
    } catch (err) {
      console.warn('[voteCalculatorService] Failed to fetch account:', err);
      return null;
    } finally {
      inflightAccountRequests.delete(cleanAccount);
    }
  })();

  inflightAccountRequests.set(cleanAccount, promise);
  return promise;
}

export function computeUpvoteValueFromContext(
  globalCtx: GlobalChainVoteContext,
  accountCtx: AccountVoteContext,
  weight: number
): UpvoteValueEstimate {
  const clampedWeight = Math.max(0, Math.min(10000, Math.abs(weight)));
  // Each 100% full upvote consumes 2% (1/50) of current voting mana -> rshares
  const rshares = (accountCtx.currentMana * (clampedWeight / 10000)) / 50;
  const steemValue =
    globalCtx.rewardFund.recentClaims > 0
      ? (rshares / globalCtx.rewardFund.recentClaims) * globalCtx.rewardFund.rewardBalanceSteem
      : 0;
  const usdValue = steemValue * globalCtx.steemPriceUsd;

  return {
    account: accountCtx.account,
    weight: clampedWeight,
    usdValue: Number.isFinite(usdValue) ? usdValue : 0,
    steemValue: Number.isFinite(steemValue) ? steemValue : 0,
    votingPowerPct: accountCtx.votingPowerPct,
    effectiveSp: accountCtx.effectiveSp,
    steemPriceUsd: globalCtx.steemPriceUsd,
  };
}

export async function estimateUpvoteValue(
  account: string,
  weight: number,
  forceRefresh = false
): Promise<UpvoteValueEstimate | null> {
  const cleanAccount = (account || '').trim().replace(/^@/, '');
  if (!cleanAccount) return null;

  const globalCtx = await fetchGlobalVoteContext(forceRefresh);
  if (!globalCtx) return null;

  const accountCtx = await fetchAccountVoteContext(cleanAccount, globalCtx.steemPerVest, forceRefresh);
  if (!accountCtx) return null;

  return computeUpvoteValueFromContext(globalCtx, accountCtx, weight);
}

export function formatUsdVoteValue(usd: number): string {
  if (usd <= 0) return '$0.000';
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  if (usd < 1) return `$${usd.toFixed(3)}`;
  return `$${usd.toFixed(2)}`;
}

export function formatSteemVoteValue(steem: number): string {
  if (steem <= 0) return '0.00';
  if (steem < 0.1) return steem.toFixed(3);
  return steem.toFixed(2);
}
