import { callWithFallback } from '../../lib/steem';

// Steem RC regenerates linearly from 0% to 100% over 5 days (432,000 seconds = 20% per 24h)
export const STEEM_RC_REGEN_SECONDS = 432_000;

// Calibrated Steem comment transaction RC costs (state + history + execution + per-byte size)
const BASE_POST_RC_MANA = 1_800_000_000;
const BASE_COMMENT_RC_MANA = 1_100_000_000;
const RC_MANA_PER_BYTE = 320_000;
const SAFETY_MARGIN_MULTIPLIER = 1.05;

export interface RcAccountRaw {
  account: string;
  rc_manabar: {
    current_mana: string | number;
    last_update_time: number;
  };
  max_rc: string | number;
}

export interface RcPreflightEstimate {
  account: string;
  currentRcMana: number;
  maxRcMana: number;
  currentRcPct: number;
  estimatedCostMana: number;
  estimatedCostPct: number;
  txBytes: number;
  hasEnoughRc: boolean;
  exceedsMaxRc: boolean;
  secondsToRecover: number;
  recoveryTimestamp: number;
  recoveryDateTimeLocal: string;
  isLowRcWarning: boolean;
  fetchedAt: number;
}

interface RcCacheEntry {
  data: RcAccountRaw;
  fetchedAt: number;
}

const RC_CACHE_TTL_MS = 25_000;
const accountRcCache = new Map<string, RcCacheEntry>();
const inflightRcRequests = new Map<string, Promise<RcAccountRaw | null>>();

export function toLocalDateTimeInputString(timestampMs: number): string {
  const d = new Date(timestampMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatRecoveryDuration(seconds: number, units: { d: string; h: string; m: string }): string {
  if (seconds <= 0) return `0${units.m}`;
  const totalMinutes = Math.ceil(seconds / 60);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const mins = totalMinutes % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}${units.d}`);
  if (hours > 0) parts.push(`${hours}${units.h}`);
  if (mins > 0 || parts.length === 0) parts.push(`${mins}${units.m}`);
  return parts.join(' ');
}

export function computeRegeneratedRcMana(raw: RcAccountRaw, nowSec = Math.floor(Date.now() / 1000)): {
  currentRcMana: number;
  maxRcMana: number;
  currentRcPct: number;
} {
  const maxRcMana = Math.max(0, Number(raw.max_rc) || 0);
  const baseMana = Math.max(0, Number(raw.rc_manabar?.current_mana) || 0);
  const lastUpdate = Number(raw.rc_manabar?.last_update_time) || nowSec;
  const elapsedSec = Math.max(0, nowSec - lastUpdate);

  if (maxRcMana <= 0) {
    return { currentRcMana: 0, maxRcMana: 0, currentRcPct: 0 };
  }

  const regenerated = (maxRcMana * elapsedSec) / STEEM_RC_REGEN_SECONDS;
  const currentRcMana = Math.min(maxRcMana, baseMana + regenerated);
  const currentRcPct = Math.min(100, Math.max(0, (currentRcMana / maxRcMana) * 100));

  return { currentRcMana, maxRcMana, currentRcPct };
}

export function estimateCommentTransactionBytes(
  body: string,
  title = '',
  tags = ''
): number {
  const encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  const utf8Length = (str: string) => (encoder ? encoder.encode(str).length : str.length * 2);
  // Signed Steem operation envelope (~260 bytes) + author/permlink/json_metadata overhead
  return 340 + utf8Length(title) + utf8Length(tags) + utf8Length(body);
}

export async function fetchRcAccount(
  account: string,
  forceRefresh = false
): Promise<RcAccountRaw | null> {
  const cleanAccount = account.trim().replace(/^@/, '').toLowerCase();
  if (!cleanAccount) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  const cached = accountRcCache.get(cleanAccount);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < RC_CACHE_TTL_MS) {
    return cached.data;
  }

  const inflight = inflightRcRequests.get(cleanAccount);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const result = await callWithFallback(
        'rc_api.find_rc_accounts',
        { accounts: [cleanAccount] },
        12000,
        { preferActiveNode: true, retries: 1 }
      );
      const record: RcAccountRaw | undefined = result?.rc_accounts?.[0];
      if (!record) return null;
      accountRcCache.set(cleanAccount, { data: record, fetchedAt: Date.now() });
      return record;
    } catch (err) {
      console.warn('[rcService] Failed to query find_rc_accounts:', err);
      return null;
    } finally {
      inflightRcRequests.delete(cleanAccount);
    }
  })();

  inflightRcRequests.set(cleanAccount, promise);
  return promise;
}

export async function estimateAccountRcPreflight(params: {
  account: string;
  body: string;
  title?: string;
  tags?: string;
  kind?: 'post' | 'comment';
  forceRefresh?: boolean;
}): Promise<RcPreflightEstimate | null> {
  const {
    account,
    body,
    title = '',
    tags = '',
    kind = 'post',
    forceRefresh = false,
  } = params;

  const raw = await fetchRcAccount(account, forceRefresh);
  if (!raw) return null;

  const { currentRcMana, maxRcMana, currentRcPct } = computeRegeneratedRcMana(raw);
  const txBytes = estimateCommentTransactionBytes(body, title, tags);
  const baseCost = kind === 'comment' ? BASE_COMMENT_RC_MANA : BASE_POST_RC_MANA;
  const estimatedCostMana = baseCost + txBytes * RC_MANA_PER_BYTE;
  const requiredMana = estimatedCostMana * SAFETY_MARGIN_MULTIPLIER;

  const estimatedCostPct = maxRcMana > 0 ? Math.min(100, (estimatedCostMana / maxRcMana) * 100) : 100;
  const exceedsMaxRc = maxRcMana <= 0 || requiredMana > maxRcMana;
  const hasEnoughRc = currentRcMana >= requiredMana;

  const deficitMana = Math.max(0, requiredMana - currentRcMana);
  const regenPerSec = maxRcMana > 0 ? maxRcMana / STEEM_RC_REGEN_SECONDS : 0;
  const secondsToRecover =
    deficitMana > 0 && regenPerSec > 0
      ? Math.ceil(deficitMana / regenPerSec)
      : 0;

  // Add a small 2-minute buffer on suggested schedule timestamp so mana is cleanly above threshold
  const recoveryTimestamp = Date.now() + (secondsToRecover > 0 ? (secondsToRecover + 120) * 1000 : 0);

  return {
    account: raw.account,
    currentRcMana,
    maxRcMana,
    currentRcPct,
    estimatedCostMana,
    estimatedCostPct,
    txBytes,
    hasEnoughRc,
    exceedsMaxRc,
    secondsToRecover,
    recoveryTimestamp,
    recoveryDateTimeLocal: toLocalDateTimeInputString(recoveryTimestamp),
    isLowRcWarning: !hasEnoughRc || currentRcPct < 15,
    fetchedAt: Date.now(),
  };
}

export function invalidateRcCache(account?: string) {
  if (account) {
    accountRcCache.delete(account.trim().replace(/^@/, '').toLowerCase());
  } else {
    accountRcCache.clear();
  }
}
