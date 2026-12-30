import React, { useState, useEffect } from 'react';
import {
  User,
  MapPin,
  Globe,
  RefreshCw,
  Search,
  UserPlus,
  UserMinus,
  VolumeX,
  Volume2,
  Calendar,
  ExternalLink,
  Award,
  KeyRound,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SteemProfileData, cleanSteemUsername } from '../../../services/steem/profileService';
import { getSafeHttpHref, isSafeImageUrl } from '../../../utils/urlSafety';

interface ReaderProfileHeaderCardProps {
  profile: SteemProfileData | null;
  targetUsername: string;
  currentUser?: string | null;
  loading: boolean;
  error: string | null;
  isFollowing: boolean;
  isMuted: boolean;
  followActionLoading: boolean;
  onSelectUsername: (username: string) => void;
  onRefresh: () => void;
  onToggleFollow?: () => Promise<void>;
  onToggleMute?: () => Promise<void>;
  onOpenFollowsTab: (subTab: 'followers' | 'following') => void;
  autoLoadProfileOnTab?: boolean;
  onLoadProfileNow?: () => void;
  onOpenAccountModal?: () => void;
  t: (key: any) => string;
}

function formatSp(val: number): string {
  if (!Number.isFinite(val)) return '0';
  if (val >= 1000) return val.toLocaleString(undefined, { maximumFractionDigits: 1 });
  return val.toFixed(2);
}

export const ReaderProfileHeaderCard: React.FC<ReaderProfileHeaderCardProps> = ({
  profile,
  targetUsername,
  currentUser,
  loading,
  error,
  isFollowing,
  isMuted,
  followActionLoading,
  onSelectUsername,
  onRefresh,
  onToggleFollow,
  onToggleMute,
  onOpenFollowsTab,
  autoLoadProfileOnTab = true,
  onLoadProfileNow,
  onOpenAccountModal,
  t,
}) => {
  const [searchInput, setSearchInput] = useState(targetUsername);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    setSearchInput(targetUsername);
    setAvatarFailed(false);
    setCoverFailed(false);
  }, [targetUsername, profile?.profileImage, profile?.coverImage]);

  const cleanCurrent = cleanSteemUsername(currentUser || '');
  const isOwnProfile = Boolean(cleanCurrent && profile && cleanCurrent === cleanSteemUsername(profile.username));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = cleanSteemUsername(searchInput);
    if (cleaned) {
      onSelectUsername(cleaned);
    }
  };

  const avatarSrc =
    !avatarFailed && profile?.profileImage
      ? profile.profileImage
      : profile
        ? `https://steemitimages.com/u/${profile.username}/avatar`
        : '';

  const coverSrc = !coverFailed && profile?.coverImage ? profile.coverImage : '';

  return (
    <div className="bg-[var(--bg-card)] border border-token rounded-2xl overflow-hidden shadow-xl">
      {/* Top Search & My Profile Bar */}
      <div className="p-3 sm:p-4 bg-[var(--bg-sidebar)]/80 border-b border-token flex flex-wrap items-center gap-2">
        <form onSubmit={handleSubmit} className="flex-1 min-w-[200px] flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-token" />
            <input
              type="text"
              value={searchInput ?? ''}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('profileSearchPlaceholder')}
              className="w-full min-h-[38px] surface-input border rounded-xl pl-9 pr-3 py-1.5 text-xs sm:text-sm outline-none focus:ring-1 focus:ring-cyan-500"
            />
          </div>
          <button
            type="submit"
            className="min-h-[38px] px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-on-accent rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer"
          >
            {t('profileOpenBtn')}
          </button>
        </form>

        {cleanCurrent && !isOwnProfile && (
          <button
            type="button"
            onClick={() => onSelectUsername(cleanCurrent)}
            className="min-h-[38px] px-3 py-1.5 surface-card hover:surface-card-hover border border-token text-cyan-400 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <User size={15} />
            <span>{t('readerNavProfile')}</span>
          </button>
        )}

        {profile && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="min-h-[38px] px-3 py-1.5 surface-card hover:surface-card-hover border border-token text-secondary hover:text-primary rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            title={t('refresh')}
          >
            <RefreshCw size={15} className={cn(loading && 'animate-spin text-cyan-400')} />
          </button>
        )}
      </div>

      {/* Empty / On-demand / Error / Initial Loading State */}
      {!profile && !loading && !error && (
        <div className="p-8 sm:p-10 text-center space-y-4">
          <User size={36} className="mx-auto text-muted-token opacity-40" />
          <div className="space-y-1.5">
            <p className="text-sm font-bold text-primary">{t('profileEmptyPromptTitle')}</p>
            <p className="text-xs text-muted-token max-w-md mx-auto">{t('profileEmptyPromptDesc')}</p>
          </div>

          {!targetUsername && (
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 max-w-sm mx-auto pt-1"
            >
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-token" />
                <input
                  type="text"
                  value={searchInput ?? ''}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder={t('profileSearchPlaceholder')}
                  className="w-full min-h-[38px] surface-input border rounded-xl pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
                />
              </div>
              <button
                type="submit"
                className="min-h-[38px] px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-on-accent rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer"
              >
                {t('profileOpenBtn')}
              </button>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {targetUsername && !autoLoadProfileOnTab && onLoadProfileNow && (
              <button
                type="button"
                onClick={onLoadProfileNow}
                className="min-h-[38px] px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-on-accent rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw size={14} />
                <span>{t('profileLoadNowBtn').replace('{user}', targetUsername)}</span>
              </button>
            )}

            {!cleanCurrent && onOpenAccountModal && (
              <button
                type="button"
                onClick={onOpenAccountModal}
                className="min-h-[38px] px-4 py-1.5 surface-card hover:surface-card-hover border border-token text-cyan-400 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <KeyRound size={14} />
                <span>{t('profileConnectAccountBtn')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {error && !loading && (
        <div className="p-8 text-center space-y-2">
          <p className="text-sm font-bold text-red-400">{t('profileLoadError')}</p>
          <p className="text-xs text-muted-token">{error}</p>
        </div>
      )}

      {loading && !profile && (
        <div className="p-12 flex flex-col items-center justify-center gap-3 text-muted-token">
          <RefreshCw size={28} className="animate-spin text-cyan-400" />
          <span className="text-xs font-medium">{t('profileLoading')}</span>
        </div>
      )}

      {/* Loaded Profile Header */}
      {profile && (
        <div>
          {/* Banner */}
          <div className="relative h-32 sm:h-44 w-full bg-[var(--bg-sidebar)] overflow-hidden border-b border-token">
            {coverSrc && isSafeImageUrl(coverSrc) ? (
              <img
                src={coverSrc}
                alt={`@${profile.username} cover`}
                referrerPolicy="no-referrer"
                onError={() => setCoverFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-r from-cyan-900/30 via-[var(--bg-sidebar)] to-purple-900/25" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-card)]/90 via-transparent to-transparent pointer-events-none" />
          </div>

          {/* Identity + Actions */}
          <div className="px-4 sm:px-6 pb-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12 relative z-10">
              <div className="flex items-end gap-4 min-w-0">
                <div className="size-20 sm:size-24 rounded-2xl border-4 border-[var(--bg-card)] bg-[var(--bg-sidebar)] overflow-hidden shadow-lg shrink-0 flex items-center justify-center">
                  {avatarSrc && !avatarFailed && isSafeImageUrl(avatarSrc) ? (
                    <img
                      src={avatarSrc}
                      alt={`@${profile.username}`}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-2xl font-bold text-cyan-400 uppercase">
                      {profile.username.slice(0, 2)}
                    </span>
                  )}
                </div>

                <div className="min-w-0 pt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg sm:text-2xl font-bold text-primary truncate">
                      {profile.name}
                    </h2>
                    <span className="inline-flex items-center gap-1 text-xs font-mono font-bold tabular-nums text-amber-400">
                      <Award size={14} />
                      {profile.reputation.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-token">
                    <span className="text-cyan-400 font-medium">@{profile.username}</span>
                    {profile.created && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={12} />
                          {new Date(profile.created + 'Z').toLocaleDateString()}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {profile.postCount.toLocaleString()} {t('posts')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Follow / Mute Actions for non-own profiles */}
              {cleanCurrent && !isOwnProfile && (
                <div className="flex items-center gap-2 shrink-0">
                  {onToggleFollow && (
                    <button
                      type="button"
                      disabled={followActionLoading}
                      onClick={() => void onToggleFollow()}
                      className={cn(
                        'min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer disabled:opacity-50',
                        isFollowing
                          ? 'surface-main border-token text-secondary hover:text-red-400 hover:border-red-500/40'
                          : 'bg-cyan-600 hover:bg-cyan-500 text-on-accent border-transparent shadow-sm',
                      )}
                    >
                      {isFollowing ? <UserMinus size={15} /> : <UserPlus size={15} />}
                      <span>{isFollowing ? t('profileUnfollowBtn') : t('profileFollowBtn')}</span>
                    </button>
                  )}

                  {onToggleMute && (
                    <button
                      type="button"
                      onClick={() => void onToggleMute()}
                      className={cn(
                        'min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer',
                        isMuted
                          ? 'bg-red-500/15 border-red-500/40 text-red-400 hover:bg-red-500/25'
                          : 'surface-main border-token text-muted-token hover:text-red-400',
                      )}
                      title={isMuted ? t('unmute') : t('muteUser')}
                    >
                      {isMuted ? <Volume2 size={15} /> : <VolumeX size={15} />}
                      <span className="hidden sm:inline">
                        {isMuted ? t('unmute') : t('muteUser')}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Bio, Location, Website & Follow Counts */}
            <div className="mt-4 space-y-2.5">
              {profile.about && (
                <p className="text-sm text-secondary leading-relaxed max-w-3xl break-words">
                  {profile.about}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-token">
                {profile.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={13} className="text-cyan-400" />
                    <span>{profile.location}</span>
                  </span>
                )}
                {getSafeHttpHref(profile.website) && (
                  <a
                    href={getSafeHttpHref(profile.website)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-cyan-400 hover:underline break-all"
                  >
                    <Globe size={13} />
                    <span>{profile.website!.replace(/^https?:\/\//, '')}</span>
                    <ExternalLink size={11} />
                  </a>
                )}

                <div className="flex items-center gap-3 sm:ml-auto">
                  <button
                    type="button"
                    onClick={() => onOpenFollowsTab('followers')}
                    className="hover:text-cyan-400 transition-colors cursor-pointer tabular-nums"
                  >
                    <strong className="text-primary">{profile.followersCount.toLocaleString()}</strong>{' '}
                    <span>{t('profileFollowersLabel')}</span>
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenFollowsTab('following')}
                    className="hover:text-cyan-400 transition-colors cursor-pointer tabular-nums"
                  >
                    <strong className="text-primary">{profile.followingCount.toLocaleString()}</strong>{' '}
                    <span>{t('profileFollowingLabel')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Chain Resource Meters: Effective SP, VP%, RC% */}
            <div className="mt-5 pt-4 border-t border-subtle-token grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Effective SP */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-token font-medium">{t('profileEffectiveSp')}</span>
                  <span className="font-mono font-bold tabular-nums text-cyan-400">
                    {formatSp(profile.effectiveSp)} SP
                  </span>
                </div>
                <div className="text-[11px] font-mono tabular-nums text-muted-token flex flex-wrap gap-x-2">
                  <span>{t('profileOwnSp')}: {formatSp(profile.ownSp)}</span>
                  {profile.receivedSp > 0 && (
                    <span className="text-emerald-400">+{formatSp(profile.receivedSp)}</span>
                  )}
                  {profile.delegatedOutSp > 0 && (
                    <span className="text-amber-400">-{formatSp(profile.delegatedOutSp)}</span>
                  )}
                </div>
              </div>

              {/* Voting Power */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-token font-medium">{t('profileVotingPower')}</span>
                  <span className="font-mono font-bold tabular-nums text-emerald-400">
                    {profile.votingPowerPct.toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 w-full bg-[var(--bg-main)] rounded-full overflow-hidden border border-subtle-token">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, profile.votingPowerPct))}%` }}
                  />
                </div>
              </div>

              {/* Resource Credits */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-token font-medium">{t('profileResourceCredits')}</span>
                  <span
                    className={cn(
                      'font-mono font-bold tabular-nums',
                      profile.rcPct !== null && profile.rcPct < 20 ? 'text-amber-400' : 'text-purple-400',
                    )}
                  >
                    {profile.rcPct !== null ? `${profile.rcPct.toFixed(1)}%` : '—'}
                  </span>
                </div>
                <div className="h-2 w-full bg-[var(--bg-main)] rounded-full overflow-hidden border border-subtle-token">
                  <div
                    className={cn(
                      'h-full transition-all duration-300',
                      profile.rcPct !== null && profile.rcPct < 20 ? 'bg-amber-500' : 'bg-purple-500',
                    )}
                    style={{ width: `${Math.min(100, Math.max(0, profile.rcPct ?? 0))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
