import React from 'react';
import { RefreshCw, Users, ChevronRight } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { SteemFollowEntry } from '../../../services/steem/profileService';
import { FollowSubTab } from '../../../hooks/reader/useReaderProfile';

interface ReaderProfileFollowListProps {
  subTab: FollowSubTab;
  onChangeSubTab: (tab: FollowSubTab) => void;
  followersCount: number;
  followingCount: number;
  followers: SteemFollowEntry[];
  following: SteemFollowEntry[];
  followersLoading: boolean;
  followingLoading: boolean;
  followersHasMore: boolean;
  followingHasMore: boolean;
  onLoadMoreFollowers: () => void;
  onLoadMoreFollowing: () => void;
  onSelectUsername: (username: string) => void;
  t: (key: any) => string;
}

export const ReaderProfileFollowList: React.FC<ReaderProfileFollowListProps> = ({
  subTab,
  onChangeSubTab,
  followersCount,
  followingCount,
  followers,
  following,
  followersLoading,
  followingLoading,
  followersHasMore,
  followingHasMore,
  onLoadMoreFollowers,
  onLoadMoreFollowing,
  onSelectUsername,
  t,
}) => {
  const entries = subTab === 'followers' ? followers : following;
  const isLoading = subTab === 'followers' ? followersLoading : followingLoading;
  const hasMore = subTab === 'followers' ? followersHasMore : followingHasMore;
  const onLoadMore = subTab === 'followers' ? onLoadMoreFollowers : onLoadMoreFollowing;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 bg-[var(--bg-sidebar)]/70 p-1 rounded-xl border border-token w-fit">
        <button
          type="button"
          onClick={() => onChangeSubTab('followers')}
          className={cn(
            'px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer tabular-nums',
            subTab === 'followers'
              ? 'bg-[rgb(var(--accent-color)/0.16)] text-cyan-400 border border-[rgb(var(--accent-color)/0.4)]'
              : 'text-muted-token hover:text-primary border border-transparent',
          )}
        >
          {t('profileFollowersLabel')} ({followersCount.toLocaleString()})
        </button>
        <button
          type="button"
          onClick={() => onChangeSubTab('following')}
          className={cn(
            'px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer tabular-nums',
            subTab === 'following'
              ? 'bg-[rgb(var(--accent-color)/0.16)] text-cyan-400 border border-[rgb(var(--accent-color)/0.4)]'
              : 'text-muted-token hover:text-primary border border-transparent',
          )}
        >
          {t('profileFollowingLabel')} ({followingCount.toLocaleString()})
        </button>
      </div>

      {isLoading && entries.length === 0 ? (
        <div className="py-12 flex justify-center text-cyan-400">
          <RefreshCw size={24} className="animate-spin" />
        </div>
      ) : entries.length === 0 ? (
        <div className="p-8 text-center bg-[var(--bg-card)] border border-token rounded-2xl text-muted-token text-sm">
          <Users size={28} className="mx-auto mb-2 opacity-30" />
          {t('profileFollowListEmpty')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {entries.map((entry, idx) => {
            const target = subTab === 'followers' ? entry.follower : entry.following;
            return (
              <button
                key={`${subTab}-${target}-${idx}`}
                type="button"
                onClick={() => onSelectUsername(target)}
                className="flex items-center justify-between gap-3 p-3 bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-token rounded-xl text-left transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={`https://steemitimages.com/u/${target}/avatar/small`}
                    alt={`@${target}`}
                    referrerPolicy="no-referrer"
                    className="size-8 rounded-lg bg-[var(--bg-sidebar)] object-cover shrink-0"
                  />
                  <span className="text-sm font-bold text-primary group-hover:text-cyan-400 truncate">
                    @{target}
                  </span>
                </div>
                <ChevronRight size={16} className="text-muted-token group-hover:text-cyan-400 shrink-0" />
              </button>
            );
          })}
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={onLoadMore}
            className="px-5 py-2 surface-card hover:surface-card-hover border border-token rounded-xl text-xs font-bold text-cyan-400 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={14} className={cn(isLoading && 'animate-spin')} />
            <span>{isLoading ? t('profileLoading') : t('readerLoadMorePosts')}</span>
          </button>
        </div>
      )}
    </div>
  );
};
