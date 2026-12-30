import React from 'react';
import { RefreshCw, Zap } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useTranslation } from '../../hooks/useTranslation';
import { useReaderActionsContext } from '../../context/readerActionsContextCore';
import { ReaderCurationSettingsPanel } from './curation/ReaderCurationSettingsPanel';
import { ReaderCurationFiltersAndMuteBar } from './curation/ReaderCurationFiltersAndMuteBar';
import { ReaderCurationActionBar } from './curation/ReaderCurationActionBar';
import { ReaderCurationPostCard } from './curation/ReaderCurationPostCard';

export const ReaderCurationView: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const { curationHook } = useReaderActionsContext();
  const {
    curationPosts,
    isCurationLoading,
    curationColumns,
    hasInitiatedCuration,
    fetchCurationFeed,
  } = curationHook;

  return (
    <div key="reader-view-curation" className="space-y-6">
      <ReaderCurationSettingsPanel />
      <ReaderCurationFiltersAndMuteBar />
      <ReaderCurationActionBar />

      {isCurationLoading && curationPosts.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-token">
          <RefreshCw className="animate-spin mb-4 text-purple-400" size={32} />
          <p className="text-sm font-medium">{t('analyzingCommunity')}</p>
        </div>
      )}

      {!hasInitiatedCuration && !isCurationLoading && (
        <div className="flex flex-col items-center justify-center py-32 text-muted-token border-2 border-dashed border-token rounded-3xl bg-[var(--bg-sidebar)]/10">
          <Zap size={48} className="mb-4 opacity-20 text-purple-400" />
          <p className="text-lg font-bold text-secondary">{t('readyToCurate')}</p>
          <p className="text-xs mb-8 max-w-xs text-center text-muted-token">
            {t('curationStartHint')}
          </p>
          <button
            onClick={fetchCurationFeed}
            className="px-8 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-purple-900/20 active:scale-95 flex items-center gap-2"
          >
            <RefreshCw size={20} />
            {t('startScan')}
          </button>
        </div>
      )}

      <div
        className={cn(
          'grid grid-cols-1 gap-6',
          curationColumns === 2
            ? 'md:grid-cols-2'
            : curationColumns === 3
              ? 'md:grid-cols-2 lg:grid-cols-3'
              : 'md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
        )}
      >
        {curationPosts.map((post) => (
          <ReaderCurationPostCard
            key={`${post.author}/${post.permlink}`}
            post={post}
          />
        ))}
      </div>

      {curationPosts.length === 0 && !isCurationLoading && hasInitiatedCuration && (
        <div className="flex flex-col items-center justify-center py-20 bg-[var(--bg-sidebar)]/30 rounded-3xl border border-dashed border-token">
          <div className="p-4 surface-card rounded-full mb-4">
            <Zap size={32} className="text-muted-token" />
          </div>
          <p className="text-lg font-bold text-secondary">{t('queueEmpty')}</p>
          <p className="text-sm text-muted-token text-center max-w-xs">
            {t('queueEmptyDesc')}
          </p>
          <button
            onClick={fetchCurationFeed}
            className="mt-6 text-purple-400 font-bold hover:underline flex items-center gap-2"
          >
            <RefreshCw size={18} /> {t('scanAgain')}
          </button>
        </div>
      )}
    </div>
  );
});

ReaderCurationView.displayName = 'ReaderCurationView';
