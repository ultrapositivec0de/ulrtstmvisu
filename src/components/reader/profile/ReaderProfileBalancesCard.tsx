import React from 'react';
import { Wallet, Shield, ArrowDownCircle, UserCheck, KeyRound } from 'lucide-react';
import { SteemProfileData, cleanSteemUsername } from '../../../services/steem/profileService';
import { useModalStore } from '../../../store/modalStore';
import { getModalPreloadHandlers, loadHiddenWalletModal } from '../../modals/modalLoaders';

interface ReaderProfileBalancesCardProps {
  profile: SteemProfileData;
  onOpenHiddenWallet?: () => void;
  t: (key: any) => string;
}

function formatNum(val: number, decimals = 3): string {
  if (!Number.isFinite(val)) return '0.000';
  return val.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export const ReaderProfileBalancesCard: React.FC<ReaderProfileBalancesCardProps> = ({
  profile,
  onOpenHiddenWallet,
  t,
}) => {
  const hasSavings = profile.savingsSteemBalanceNum > 0 || profile.savingsSbdBalanceNum > 0;

  const handleOpenHiddenWallet = () => {
    if (onOpenHiddenWallet) {
      onOpenHiddenWallet();
      return;
    }
    useModalStore.getState().setActiveModal('hiddenWallet', {
      targetAccount: cleanSteemUsername(profile.username),
    });
  };

  return (
    <div className="bg-[var(--bg-card)] border border-token rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
            <Wallet size={16} />
          </div>
          <h3 className="text-xs sm:text-sm font-bold text-primary">
            {t('profileWalletOverviewTitle')}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            {...getModalPreloadHandlers(loadHiddenWalletModal)}
            onClick={handleOpenHiddenWallet}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[rgb(var(--accent-color)/0.14)] hover:bg-[rgb(var(--accent-color)/0.24)] border border-[rgb(var(--accent-color)/0.4)] text-cyan-400 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <KeyRound size={12} />
            <span>{t('walletOpenHiddenOpsBtn')}</span>
          </button>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-token bg-[var(--bg-main)]/70 border border-subtle-token px-2.5 py-0.5 rounded-md">
            <Shield size={11} className="text-cyan-400" />
            {t('profileWalletReadOnlyBadge')}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-xl bg-[var(--bg-main)]/55 border border-subtle-token space-y-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-token block">
            {t('profileBalanceSteem')}
          </span>
          <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-primary truncate">
            {formatNum(profile.steemBalanceNum)} <span className="text-[10px] text-cyan-400">STEEM</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[var(--bg-main)]/55 border border-subtle-token space-y-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-token block">
            {t('profileBalanceSbd')}
          </span>
          <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-primary truncate">
            {formatNum(profile.sbdBalanceNum)} <span className="text-[10px] text-emerald-400">SBD</span>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[var(--bg-main)]/55 border border-subtle-token space-y-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-token block">
            {t('profileBalanceSavings')}
          </span>
          <div className="text-xs sm:text-sm font-mono font-bold tabular-nums text-secondary truncate">
            {hasSavings ? (
              <span>
                {formatNum(profile.savingsSteemBalanceNum)} / {formatNum(profile.savingsSbdBalanceNum)}
              </span>
            ) : (
              <span className="text-muted-token">0.000 STEEM / SBD</span>
            )}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[var(--bg-main)]/55 border border-subtle-token space-y-0.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-token flex items-center gap-1">
            <UserCheck size={11} className="text-purple-400" />
            <span>{t('profileBalanceAct')}</span>
          </span>
          <div className="text-sm sm:text-base font-mono font-bold tabular-nums text-purple-400">
            {profile.pendingClaimedAccounts}
          </div>
        </div>
      </div>

      {profile.isPoweringDown && (
        <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-400">
            <ArrowDownCircle size={14} />
            <span>{t('profilePowerDownStatus')}</span>
          </span>
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px] text-secondary">
            <span>
              {t('profilePowerDownWeekly')}: <strong className="text-primary">{formatNum(profile.vestingWithdrawRateSp, 2)} SP</strong>
            </span>
            {profile.nextVestingWithdrawal && (
              <span>
                {t('profilePowerDownNext')}: {new Date(profile.nextVestingWithdrawal + 'Z').toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
