import React from 'react';
import { Gift, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { SteemProfileData, cleanSteemUsername } from '../../../services/steem/profileService';

interface ReaderProfileRewardsBannerProps {
  profile: SteemProfileData;
  currentUser?: string | null;
  claiming: boolean;
  claimError: string | null;
  claimSuccess: boolean;
  onClaimRewards: () => Promise<void>;
  t: (key: any) => string;
}

export const ReaderProfileRewardsBanner: React.FC<ReaderProfileRewardsBannerProps> = ({
  profile,
  currentUser,
  claiming,
  claimError,
  claimSuccess,
  onClaimRewards,
  t,
}) => {
  const isOwnProfile =
    Boolean(currentUser) &&
    cleanSteemUsername(currentUser || '') === cleanSteemUsername(profile.username);

  if (!profile.hasClaimableRewards && !claimSuccess && !claimError) {
    return null;
  }

  const rewardParts: string[] = [];
  if (profile.rewardSteemNum > 0) rewardParts.push(profile.rewardSteem);
  if (profile.rewardSbdNum > 0) rewardParts.push(profile.rewardSbd);
  if (profile.rewardVestingSteemNum > 0) {
    rewardParts.push(`${profile.rewardVestingSteem.replace(' STEEM', '')} SP`);
  }

  return (
    <div className="bg-[var(--bg-card)] border border-emerald-500/35 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
      <div className="flex items-start sm:items-center gap-3">
        <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
          {claimSuccess ? <CheckCircle2 size={20} /> : <Gift size={20} />}
        </div>
        <div className="space-y-0.5">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
            {claimSuccess ? t('profileClaimSuccess') : t('profilePendingRewardsTitle')}
          </div>
          {profile.hasClaimableRewards && (
            <div className="text-sm font-mono font-bold tabular-nums text-primary">
              {rewardParts.join(' · ')}
            </div>
          )}
          {!isOwnProfile && profile.hasClaimableRewards && (
            <p className="text-[11px] text-muted-token">{t('profileClaimOwnAccountHint')}</p>
          )}
          {claimError && (
            <p className="text-xs text-red-400 flex items-center gap-1 pt-0.5">
              <AlertTriangle size={13} />
              <span>{claimError}</span>
            </p>
          )}
        </div>
      </div>

      {isOwnProfile && profile.hasClaimableRewards && (
        <button
          type="button"
          disabled={claiming}
          onClick={() => void onClaimRewards()}
          className="min-h-[40px] px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer shrink-0 whitespace-nowrap"
        >
          {claiming ? <RefreshCw size={16} className="animate-spin" /> : <Gift size={16} />}
          <span>{claiming ? t('profileClaimingBtn') : t('profileClaimRewardsBtn')}</span>
        </button>
      )}
    </div>
  );
};
