import { callWithFallback } from '../../lib/steem';
import { SecurityService } from '../securityService';
import { AuthType, SteemPost } from '../../types';
import { fetchRcAccount, computeRegeneratedRcMana } from './rcService';
import { fetchGlobalVoteContext, STEEM_VOTING_MANA_REGEN_SECONDS } from './voteCalculatorService';

export interface SteemProfileData {
  username: string;
  name: string;
  about: string;
  location: string;
  website: string;
  profileImage: string;
  coverImage: string;
  reputation: number;
  created: string;
  postCount: number;
  followersCount: number;
  followingCount: number;
  ownSp: number;
  delegatedOutSp: number;
  receivedSp: number;
  effectiveSp: number;
  votingPowerPct: number;
  rcPct: number | null;
  rewardSteem: string;
  rewardSbd: string;
  rewardVests: string;
  rewardVestingSteem: string;
  rewardSteemNum: number;
  rewardSbdNum: number;
  rewardVestingSteemNum: number;
  hasClaimableRewards: boolean;
  steemBalance: string;
  steemBalanceNum: number;
  sbdBalance: string;
  sbdBalanceNum: number;
  savingsSteemBalance: string;
  savingsSteemBalanceNum: number;
  savingsSbdBalance: string;
  savingsSbdBalanceNum: number;
  pendingClaimedAccounts: number;
  isPoweringDown: boolean;
  vestingWithdrawRateSp: number;
  nextVestingWithdrawal: string;
}

export interface SteemFollowEntry {
  follower: string;
  following: string;
  what: string[];
}

function parseAssetAmount(asset: unknown): number {
  if (typeof asset === 'number') return Number.isFinite(asset) ? asset : 0;
  if (typeof asset === 'string') {
    const num = parseFloat(asset.split(' ')[0]);
    return Number.isFinite(num) ? num : 0;
  }
  return 0;
}

export function cleanSteemUsername(raw: string): string {
  return (raw || '').trim().replace(/^@+/, '').toLowerCase();
}

export function steemRepToScore(rawRep: string | number | undefined): number {
  if (rawRep === undefined || rawRep === null || rawRep === '') return 25;
  const repNum = typeof rawRep === 'number' ? rawRep : parseFloat(String(rawRep));
  if (!Number.isFinite(repNum) || repNum === 0) return 25;

  const isNegative = repNum < 0;
  const abs = Math.abs(repNum);
  const log = Math.log10(abs);
  let out = Math.max(log - 9, 0);
  if (isNegative) out *= -1;
  out = out * 9 + 25;
  return Math.round(out * 10) / 10;
}

export function sanitizeProfileUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  const candidate =
    trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : trimmed.startsWith('//')
        ? `https:${trimmed}`
        : trimmed.includes('.') && !trimmed.includes(':') && !trimmed.includes(' ')
          ? `https://${trimmed}`
          : '';

  if (!candidate) return '';

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

function parseProfileMetadata(acc: any): {
  name: string;
  about: string;
  location: string;
  website: string;
  profileImage: string;
  coverImage: string;
} {
  let profileObj: Record<string, any> = {};

  for (const field of [acc?.posting_json_metadata, acc?.json_metadata]) {
    if (!field) continue;
    try {
      const parsed = typeof field === 'string' ? JSON.parse(field) : field;
      if (parsed && typeof parsed.profile === 'object' && parsed.profile !== null) {
        profileObj = { ...parsed.profile, ...profileObj };
      }
    } catch {
      // Ignore malformed metadata JSON
    }
  }

  return {
    name: typeof profileObj.name === 'string' ? profileObj.name.trim() : '',
    about: typeof profileObj.about === 'string' ? profileObj.about.trim() : '',
    location: typeof profileObj.location === 'string' ? profileObj.location.trim() : '',
    website: sanitizeProfileUrl(profileObj.website),
    profileImage: sanitizeProfileUrl(profileObj.profile_image),
    coverImage: sanitizeProfileUrl(profileObj.cover_image),
  };
}

export async function fetchSteemProfile(
  username: string,
  forceRefresh = false,
): Promise<SteemProfileData | null> {
  const cleanUser = cleanSteemUsername(username);
  if (!cleanUser) return null;

  const [accountsRes, followCountRes, rcRaw, globalCtx] = await Promise.all([
    callWithFallback('condenser_api.get_accounts', [[cleanUser]], 15000, { preferActiveNode: true }),
    callWithFallback('condenser_api.get_follow_count', [cleanUser], 12000, { preferActiveNode: true }).catch(() => null),
    fetchRcAccount(cleanUser, forceRefresh).catch(() => null),
    fetchGlobalVoteContext(forceRefresh).catch(() => null),
  ]);

  const acc = Array.isArray(accountsRes) ? accountsRes[0] : null;
  if (!acc || !acc.name) return null;

  const steemPerVest = globalCtx?.steemPerVest || 0;
  const ownVests = parseAssetAmount(acc.vesting_shares);
  const delegatedVests = parseAssetAmount(acc.delegated_vesting_shares);
  const receivedVests = parseAssetAmount(acc.received_vesting_shares);
  const effectiveVests = Math.max(0, ownVests + receivedVests - delegatedVests);

  const ownSp = ownVests * steemPerVest;
  const delegatedOutSp = delegatedVests * steemPerVest;
  const receivedSp = receivedVests * steemPerVest;
  const effectiveSp = effectiveVests * steemPerVest;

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

  let rcPct: number | null = null;
  if (rcRaw) {
    rcPct = computeRegeneratedRcMana(rcRaw).currentRcPct;
  }

  const rewardSteem = typeof acc.reward_steem_balance === 'string' ? acc.reward_steem_balance : '0.000 STEEM';
  const rewardSbd = typeof acc.reward_sbd_balance === 'string' ? acc.reward_sbd_balance : '0.000 SBD';
  const rewardVests = typeof acc.reward_vesting_balance === 'string' ? acc.reward_vesting_balance : '0.000000 VESTS';
  const rewardVestingSteem =
    typeof acc.reward_vesting_steem === 'string' ? acc.reward_vesting_steem : '0.000 STEEM';

  const rewardSteemNum = parseAssetAmount(rewardSteem);
  const rewardSbdNum = parseAssetAmount(rewardSbd);
  const rewardVestingSteemNum = parseAssetAmount(rewardVestingSteem);
  const rewardVestsNum = parseAssetAmount(rewardVests);

  const hasClaimableRewards =
    rewardSteemNum > 0 || rewardSbdNum > 0 || rewardVestingSteemNum > 0 || rewardVestsNum > 0;

  const steemBalance = typeof acc.balance === 'string' ? acc.balance : '0.000 STEEM';
  const sbdBalance = typeof acc.sbd_balance === 'string' ? acc.sbd_balance : '0.000 SBD';
  const savingsSteemBalance = typeof acc.savings_balance === 'string' ? acc.savings_balance : '0.000 STEEM';
  const savingsSbdBalance = typeof acc.savings_sbd_balance === 'string' ? acc.savings_sbd_balance : '0.000 SBD';
  const steemBalanceNum = parseAssetAmount(steemBalance);
  const sbdBalanceNum = parseAssetAmount(sbdBalance);
  const savingsSteemBalanceNum = parseAssetAmount(savingsSteemBalance);
  const savingsSbdBalanceNum = parseAssetAmount(savingsSbdBalance);
  const pendingClaimedAccounts = Math.max(0, Number(acc.pending_claimed_accounts) || 0);

  const withdrawRateVests = parseAssetAmount(acc.vesting_withdraw_rate);
  const nextVestingRaw = typeof acc.next_vesting_withdrawal === 'string' ? acc.next_vesting_withdrawal : '';
  const hasActiveNextWithdrawal = Boolean(
    nextVestingRaw &&
    !nextVestingRaw.startsWith('1969-') &&
    !nextVestingRaw.startsWith('1970-'),
  );
  const isPoweringDown = withdrawRateVests > 0 && hasActiveNextWithdrawal;
  const vestingWithdrawRateSp = withdrawRateVests * steemPerVest;

  const meta = parseProfileMetadata(acc);

  return {
    username: acc.name,
    name: meta.name || acc.name,
    about: meta.about,
    location: meta.location,
    website: meta.website,
    profileImage: meta.profileImage,
    coverImage: meta.coverImage,
    reputation: steemRepToScore(acc.reputation),
    created: typeof acc.created === 'string' ? acc.created : '',
    postCount: Number(acc.post_count) || 0,
    followersCount: Number(followCountRes?.follower_count) || 0,
    followingCount: Number(followCountRes?.following_count) || 0,
    ownSp,
    delegatedOutSp,
    receivedSp,
    effectiveSp,
    votingPowerPct,
    rcPct,
    rewardSteem,
    rewardSbd,
    rewardVests,
    rewardVestingSteem,
    rewardSteemNum,
    rewardSbdNum,
    rewardVestingSteemNum,
    hasClaimableRewards,
    steemBalance,
    steemBalanceNum,
    sbdBalance,
    sbdBalanceNum,
    savingsSteemBalance,
    savingsSteemBalanceNum,
    savingsSbdBalance,
    savingsSbdBalanceNum,
    pendingClaimedAccounts,
    isPoweringDown,
    vestingWithdrawRateSp,
    nextVestingWithdrawal: hasActiveNextWithdrawal ? nextVestingRaw : '',
  };
}

export async function fetchProfileBlog(
  username: string,
  startAuthor = '',
  startPermlink = '',
  limit = 15,
): Promise<SteemPost[]> {
  const cleanUser = cleanSteemUsername(username);
  if (!cleanUser) return [];

  const query: Record<string, any> = { tag: cleanUser, limit };
  if (startAuthor && startPermlink) {
    query.start_author = startAuthor;
    query.start_permlink = startPermlink;
  }
  const result = await callWithFallback('condenser_api.get_discussions_by_blog', [query], 15000, {
    preferActiveNode: true,
  });
  return Array.isArray(result) ? result : [];
}

export async function fetchProfilePosts(
  username: string,
  startPermlink = '',
  beforeDate = '2035-01-01T00:00:00',
  limit = 15,
): Promise<SteemPost[]> {
  const cleanUser = cleanSteemUsername(username);
  if (!cleanUser) return [];

  const result = await callWithFallback(
    'condenser_api.get_discussions_by_author_before_date',
    [cleanUser, startPermlink, beforeDate, limit],
    15000,
    { preferActiveNode: true },
  );
  return Array.isArray(result) ? result : [];
}

export async function fetchProfileComments(
  username: string,
  startAuthor = '',
  startPermlink = '',
  limit = 20,
): Promise<SteemPost[]> {
  const cleanUser = cleanSteemUsername(username);
  if (!cleanUser) return [];

  const query: Record<string, any> = {
    start_author: startAuthor || cleanUser,
    limit,
  };
  if (startPermlink) {
    query.start_permlink = startPermlink;
  }
  const result = await callWithFallback('condenser_api.get_discussions_by_comments', [query], 15000, {
    preferActiveNode: true,
  });
  return Array.isArray(result) ? result : [];
}

export async function fetchProfileFollowers(
  username: string,
  startFollower = '',
  limit = 30,
): Promise<SteemFollowEntry[]> {
  const cleanUser = cleanSteemUsername(username);
  if (!cleanUser) return [];

  try {
    const res = await callWithFallback(
      'condenser_api.get_followers',
      [cleanUser, startFollower, 'blog', limit],
      12000,
      { preferActiveNode: true },
    );
    return Array.isArray(res) ? res : [];
  } catch {
    const res = await callWithFallback(
      'follow_api.get_followers',
      [cleanUser, startFollower, 'blog', limit],
      12000,
      { preferActiveNode: true },
    );
    return Array.isArray(res) ? res : [];
  }
}

export async function fetchProfileFollowing(
  username: string,
  startFollowing = '',
  limit = 30,
): Promise<SteemFollowEntry[]> {
  const cleanUser = cleanSteemUsername(username);
  if (!cleanUser) return [];

  try {
    const res = await callWithFallback(
      'condenser_api.get_following',
      [cleanUser, startFollowing, 'blog', limit],
      12000,
      { preferActiveNode: true },
    );
    return Array.isArray(res) ? res : [];
  } catch {
    const res = await callWithFallback(
      'follow_api.get_following',
      [cleanUser, startFollowing, 'blog', limit],
      12000,
      { preferActiveNode: true },
    );
    return Array.isArray(res) ? res : [];
  }
}

export async function checkFollowRelationship(
  follower: string,
  target: string,
): Promise<{ isFollowing: boolean; isMuted: boolean }> {
  const cleanFollower = cleanSteemUsername(follower);
  const cleanTarget = cleanSteemUsername(target);
  if (!cleanFollower || !cleanTarget || cleanFollower === cleanTarget) {
    return { isFollowing: false, isMuted: false };
  }

  const [blogRes, ignoreRes] = await Promise.all([
    callWithFallback('condenser_api.get_following', [cleanFollower, cleanTarget, 'blog', 1], 10000).catch(() => []),
    callWithFallback('condenser_api.get_following', [cleanFollower, cleanTarget, 'ignore', 1], 10000).catch(() => []),
  ]);

  const isFollowing = Array.isArray(blogRes) && blogRes.some((item: any) => item?.following === cleanTarget);
  const isMuted = Array.isArray(ignoreRes) && ignoreRes.some((item: any) => item?.following === cleanTarget);
  return { isFollowing, isMuted };
}

export async function claimRewardsWithKeyOrKeychain(params: {
  account: string;
  rewardSteem: string;
  rewardSbd: string;
  rewardVests: string;
  authType: AuthType | 'VAULT';
}): Promise<void> {
  const { account, rewardSteem, rewardSbd, rewardVests, authType } = params;
  const cleanAccount = cleanSteemUsername(account);
  if (!cleanAccount) throw new Error('Account is required');

  if (authType === 'KEYCHAIN') {
    if (typeof window === 'undefined' || !(window as any).steem_keychain) {
      throw new Error('Steem Keychain extension not found');
    }
    const op = [
      'claim_reward_balance',
      {
        account: cleanAccount,
        reward_steem: rewardSteem,
        reward_sbd: rewardSbd,
        reward_vests: rewardVests,
      },
    ];
    await new Promise((resolve, reject) => {
      (window as any).steem_keychain.requestBroadcast(cleanAccount, [op], 'Posting', (res: any) => {
        if (res?.success) resolve(res);
        else reject(new Error(res?.message || 'Keychain claim rewards failed'));
      });
    });
  } else {
    await SecurityService.broadcastClaimRewardBalance(
      cleanAccount,
      rewardSteem,
      rewardSbd,
      rewardVests,
    );
  }
}
