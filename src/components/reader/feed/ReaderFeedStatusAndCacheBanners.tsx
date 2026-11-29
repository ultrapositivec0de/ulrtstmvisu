import React from 'react';
import {
  Layout,
  RefreshCw,
  FileText,
  Hash,
  Layers,
  Trash2,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { ReaderConfig } from '../../../types';
import { FetchProgressState } from '../../../hooks/reader/useReaderFeedData';

interface CachedTagEntry {
  tag: string;
  count: number;
  fetchedAt: number;
}

interface ReaderFeedCachedTagsBarProps {
  cachedTagEntries: CachedTagEntry[];
  selectedCacheTags: string[];
  feedPostsCount: number;
  onToggleCacheTag: (tagKey: string) => void;
  onClearSelectedCacheTags: () => void;
  onClearAllTagCache?: () => void;
  t: (key: any) => string;
}

export const ReaderFeedCachedTagsBar: React.FC<ReaderFeedCachedTagsBarProps> = ({
  cachedTagEntries,
  selectedCacheTags,
  feedPostsCount,
  onToggleCacheTag,
  onClearSelectedCacheTags,
  onClearAllTagCache,
  t,
}) => {
  if (cachedTagEntries.length === 0) return null;

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-token flex items-center gap-1.5">
          <Layers size={14} className="text-cyan-400 shrink-0" />
          <span>{t('cachedTagsViewLabel')}</span>
        </span>
        {onClearAllTagCache && (
          <button
            type="button"
            onClick={onClearAllTagCache}
            className="min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-medium text-muted-token hover:text-red-400 hover:bg-[var(--bg-card-hover)]/70 transition-colors flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
            title={t('clearTagCache')}
          >
            <Trash2 size={13} />
            <span className="hidden sm:inline">{t('clearTagCache')}</span>
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onClearSelectedCacheTags}
          className={cn(
            'min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5',
            selectedCacheTags.length === 0
              ? 'bg-[rgb(var(--accent-color)/0.16)] text-cyan-400 border-[rgb(var(--accent-color)/0.5)]'
              : 'bg-[var(--bg-sidebar)]/70 text-muted-token border-token hover:text-primary hover:border-[var(--border-focus)]',
          )}
        >
          <span>{t('cachedTagsAll')}</span>
          <span className="font-mono text-[11px] opacity-80 tabular-nums">({feedPostsCount})</span>
        </button>
        {cachedTagEntries.map((entry) => {
          const isSelected = selectedCacheTags.includes(entry.tag);
          const label = entry.tag === '__all__' ? t('cachedAllFeedLabel') : `#${entry.tag}`;
          return (
            <button
              key={entry.tag}
              type="button"
              onClick={() => onToggleCacheTag(entry.tag)}
              className={cn(
                'min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5',
                isSelected
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                  : 'bg-[var(--bg-sidebar)]/70 text-secondary border-token hover:text-primary hover:border-[var(--border-focus)]',
              )}
            >
              <span>{label}</span>
              <span className="font-mono text-[11px] opacity-80 tabular-nums">({entry.count})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface ReaderFeedEmptyStatesProps {
  loading: boolean;
  fetchProgress: FetchProgressState | null;
  isNoTagAndDisabled: boolean;
  postsCount: number;
  hasInitiatedFeed: boolean;
  config: ReaderConfig;
  fetchFavoriteCorePosts?: () => void;
  setSearchTag: (tag: string) => void;
  fetchPosts: (customTag?: string, options?: { forceRefresh?: boolean }) => void;
  t: (key: any) => string;
}

export const ReaderFeedEmptyStates: React.FC<ReaderFeedEmptyStatesProps> = ({
  loading,
  fetchProgress,
  isNoTagAndDisabled,
  postsCount,
  hasInitiatedFeed,
  config,
  fetchFavoriteCorePosts,
  setSearchTag,
  fetchPosts,
  t,
}) => {
  return (
    <>
      {loading && fetchProgress && (
        <div className="bg-[var(--bg-card)] border border-cyan-500/30 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-secondary">
          <div className="flex items-center gap-2 min-w-0">
            <RefreshCw size={15} className="animate-spin text-cyan-400 shrink-0" />
            <span className="truncate">
              {fetchProgress.currentTag
                ? t('fetchingTagProgress')
                    .replace('{tag}', `#${fetchProgress.currentTag}`)
                    .replace('{current}', String(fetchProgress.completed + 1))
                    .replace('{total}', String(fetchProgress.total))
                : t('fetchingPosts')}
            </span>
          </div>
          <span className="font-mono text-cyan-400 tabular-nums shrink-0">
            {fetchProgress.completed + 1}/{fetchProgress.total}
          </span>
        </div>
      )}

      {isNoTagAndDisabled && !loading && postsCount === 0 && (
        <div className="text-center py-20 px-4 text-muted-token bg-[var(--bg-sidebar)]/30 rounded-2xl border border-subtle-token flex flex-col items-center">
          <div className="size-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 mb-4 shadow-sm">
            <Hash size={32} />
          </div>
          <p className="text-lg font-bold text-primary">{t('noTagSelected')}</p>
          <p className="text-xs sm:text-sm text-muted-token max-w-md mx-auto mt-1.5 mb-6">
            {t('noTagSelectedDesc')}
          </p>

          {config.favoriteTags && config.favoriteTags.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-lg mb-6">
              {config.favoriteTags.length > 1 && fetchFavoriteCorePosts && (
                <button
                  type="button"
                  onClick={fetchFavoriteCorePosts}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                >
                  <Layers size={13} />
                  <span>{t('loadAllFavoriteTags')}</span>
                </button>
              )}
              {config.favoriteTags.map((tag) => {
                const clean = tag.replace(/^[#@]+/, '');
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSearchTag(clean);
                      fetchPosts(clean);
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold surface-card hover:bg-[rgb(var(--accent-color)/0.16)] text-secondary hover:text-cyan-400 border border-token hover:border-[rgb(var(--accent-color)/0.5)] transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                  >
                    <Hash size={13} className="text-cyan-400" />
                    <span>{clean}</span>
                  </button>
                );
              })}
            </div>
          )}

          <p className="text-xs text-muted-token">{t('orEnableInSettings')}</p>
        </div>
      )}

      {!isNoTagAndDisabled && !hasInitiatedFeed && !loading && postsCount === 0 && (
        <div className="flex flex-col items-center justify-center py-32 text-muted-token border-2 border-dashed border-token rounded-3xl bg-[var(--bg-sidebar)]/10">
          <Layout size={48} className="mb-4 opacity-20 text-muted-token" />
          <p className="text-lg font-bold text-secondary">{t('feedWaiting')}</p>
          <p className="text-xs mb-8 max-w-xs text-center text-muted-token">{t('feedWaitingDesc')}</p>
          <button
            type="button"
            onClick={() => fetchPosts()}
            className="px-8 py-3 surface-card hover:surface-card-hover text-primary border border-token rounded-xl text-sm font-bold transition-all active:scale-95 flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw size={20} />
            {t('loadPosts')}
          </button>
        </div>
      )}

      {loading && postsCount === 0 && !fetchProgress && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-token">
          <RefreshCw className="animate-spin mb-4 text-muted-token" size={32} />
          <p className="text-sm">{t('fetchingPosts')}</p>
        </div>
      )}

      {!isNoTagAndDisabled && postsCount === 0 && !loading && hasInitiatedFeed && (
        <div className="text-center py-20 text-muted-token bg-[var(--bg-sidebar)]/30 rounded-2xl border border-subtle-token">
          <FileText size={48} className="mx-auto mb-4 opacity-20" />
          <p className="text-lg font-bold">{t('emptyFeed')}</p>
          <p className="text-sm text-muted-token">{t('emptyFeedDesc')}</p>
          <button
            type="button"
            onClick={() => fetchPosts(undefined, { forceRefresh: true })}
            className="mt-4 text-cyan-500 hover:underline flex items-center gap-2 mx-auto cursor-pointer"
          >
            <RefreshCw size={18} /> {t('tryAgain')}
          </button>
        </div>
      )}
    </>
  );
};
