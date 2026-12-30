import React from 'react';
import {
  Sliders,
  X,
  Search,
  BellRing,
  RefreshCw,
  Layers,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { AccountSelector } from '../common/AccountSelector';
import { useReaderStore } from '../../store/readerStore';
import { useAuthSessionStore } from '../../store/authSessionStore';
import { useTranslation } from '../../hooks/useTranslation';
import { useReaderActionsContext } from '../../context/readerActionsContextCore';

export const ReaderQuickPanel: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const {
    currentUser,
    feedHook: feed,
    curationHook: curation,
    currentFontSize,
    handleDecreaseFontSize,
    handleIncreaseFontSize,
    onSelectAccount,
    onOpenVaultManager,
  } = useReaderActionsContext();

  const showQuickPanel = useReaderStore((s) => s.showQuickPanel);
  const setShowQuickPanel = useReaderStore((s) => s.setShowQuickPanel);
  const viewMode = useReaderStore((s) => s.viewMode);
  const searchTag = useReaderStore((s) => s.searchTag);
  const setSearchTag = useReaderStore((s) => s.setSearchTag);
  const config = useReaderStore((s) => s.config);
  const setConfig = useReaderStore((s) => s.setConfig);
  const expandedPosts = useReaderStore((s) => s.expandedPosts);
  const setExpandedPosts = useReaderStore((s) => s.setExpandedPosts);

  const authType = useAuthSessionStore((s) => s.authType);
  const keychainAccounts = useAuthSessionStore((s) => s.keychainAccounts);
  const vaultAccounts = useAuthSessionStore((s) => s.vaultAccounts);
  const selectedVaultUser = useAuthSessionStore((s) => s.selectedVaultUser);
  const addKeychainAccount = useAuthSessionStore((s) => s.addKeychainAccount);

  return (
    <AnimatePresence>
      {showQuickPanel && (
        <motion.div
          key="reader-mobile-quick-panel"
          initial={{ opacity: 1, y: '100%' }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 1, y: '100%' }}
          transition={{ type: 'spring', damping: 30, stiffness: 220 }}
          className="fixed left-0 right-0 z-[65] surface-sidebar border-t border-token p-4 flex flex-col gap-3 pointer-events-auto"
          style={{
            bottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))',
            maxHeight: 'calc(100dvh - 5rem - env(safe-area-inset-top, 0px))',
          }}
        >
          {/* Header & Close */}
          <div className="flex items-center justify-between pb-1.5 border-b border-token">
            <div className="flex items-center gap-2">
              <Sliders size={16} className="text-cyan-400" />
              <span className="text-xs font-bold text-primary uppercase tracking-wider">
                {t('mobileQuickControls')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowQuickPanel(false)}
              className="p-1 text-muted-token hover:text-primary rounded-lg hover:surface-card transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          {/* Account & Signing Mode Selector */}
          {onSelectAccount && (
            <div className="flex items-center justify-between gap-2 p-2 bg-[var(--bg-main)]/60 rounded-xl border border-subtle-token">
              <span className="text-[10px] font-bold text-muted-token uppercase tracking-wider">
                {t('selectAccount')}
              </span>
              <AccountSelector
                authType={authType || 'KEYCHAIN'}
                currentUsername={currentUser || ''}
                selectedVaultUser={selectedVaultUser || ''}
                keychainAccounts={keychainAccounts}
                vaultAccounts={vaultAccounts}
                onSelectAccount={onSelectAccount}
                onAddKeychainAccount={addKeychainAccount}
                onOpenVaultManager={onOpenVaultManager}
                t={t}
              />
            </div>
          )}

          {/* Tag Search */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-muted-token uppercase tracking-wider">
              {t('searchTag')}
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-token"
                  size={15}
                />
                <input
                  type="text"
                  value={viewMode === 'curation' ? curation.curationTagInput || '' : searchTag || ''}
                  onChange={(e) => {
                    if (viewMode === 'curation') {
                      curation.setCurationTagInput(e.target.value);
                    } else {
                      setSearchTag(e.target.value);
                    }
                  }}
                  placeholder={t('tagSearchPlaceholder')}
                  className="w-full surface-input border rounded-xl py-2 pl-9 pr-3 text-xs outline-none focus:ring-1 focus:ring-cyan-500"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (viewMode === 'curation') {
                        curation.fetchCurationFeed(curation.curationTagInput.trim());
                      } else {
                        feed.handleSearch();
                      }
                      setShowQuickPanel(false);
                    }
                  }}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (viewMode === 'curation') {
                    curation.fetchCurationFeed(curation.curationTagInput.trim());
                  } else {
                    feed.handleSearch();
                  }
                  setShowQuickPanel(false);
                }}
                className="px-3.5 py-2 bg-cyan-600 hover:bg-cyan-500 text-on-accent rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer shadow-sm active:scale-95"
              >
                {t('search')}
              </button>
            </div>

            {/* Quick Favorite Tag Chips for Mobile */}
            {viewMode === 'feed' && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                {(config.favoriteTags || []).length > 1 && feed.fetchFavoriteCorePosts && (() => {
                  const favsJoined = (config.favoriteTags || []).map((ft) => ft.replace(/^[#@]+/, '').toLowerCase()).join(' ');
                  const isCoreActive = (searchTag || '').trim().toLowerCase() === favsJoined;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        feed.fetchFavoriteCorePosts();
                        setShowQuickPanel(false);
                      }}
                      title={t('loadAllFavoriteTagsTitle')}
                      className={cn(
                        'px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all shrink-0 border flex items-center gap-1 cursor-pointer',
                        isCoreActive
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm'
                          : 'surface-main text-amber-300/90 border-amber-500/30 hover:bg-amber-500/15'
                      )}
                    >
                      <Layers size={12} />
                      <span>{t('loadAllFavoriteTags')}</span>
                    </button>
                  );
                })()}
                {(config.favoriteTags || []).map((tag) => {
                  const cleanTag = tag.replace(/^#/, '');
                  const isActive = (searchTag || '').trim().toLowerCase() === cleanTag.toLowerCase();
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        setSearchTag(cleanTag);
                        feed.fetchPosts(cleanTag);
                        setShowQuickPanel(false);
                      }}
                      className={cn(
                        'px-2.5 py-1 rounded-full text-[11px] font-medium transition-all shrink-0 border cursor-pointer',
                        isActive
                          ? 'bg-[rgb(var(--accent-color)/0.16)] text-cyan-400 border-[rgb(var(--accent-color)/0.5)] shadow-sm'
                          : 'surface-main text-muted-token border-token hover:text-primary'
                      )}
                    >
                      #{cleanTag}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Auto-Inbox & Font Size Controls */}
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setConfig((c) => ({ ...c, autoShowInbox: !c.autoShowInbox }))}
              className={cn(
                'flex items-center justify-between p-2.5 rounded-xl border transition-all text-xs font-bold cursor-pointer',
                config.autoShowInbox
                  ? 'bg-[rgb(var(--accent-color)/0.16)] text-cyan-400 border-[rgb(var(--accent-color)/0.4)]'
                  : 'bg-[var(--bg-main)]/80 text-muted-token border-token hover:surface-card',
              )}
            >
              <div className="flex items-center gap-1.5">
                <BellRing
                  size={15}
                  className={config.autoShowInbox ? 'text-cyan-400' : 'opacity-60'}
                />
                <span className="truncate">{t('autoInboxActive')}</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded surface-sidebar border border-subtle-token font-mono shrink-0">
                {config.autoShowInbox ? t('on') : t('off')}
              </span>
            </button>

            <div className="flex items-center justify-between p-1.5 bg-[var(--bg-main)]/80 border border-token rounded-xl">
              <button
                type="button"
                onClick={handleDecreaseFontSize}
                className="p-1 text-muted-token hover:text-primary hover:surface-card rounded-lg transition-colors cursor-pointer"
                title={t('headerFontDecreaseTitle')}
              >
                <span className="font-bold text-xs">A-</span>
              </button>
              <span className="text-xs font-mono font-bold text-cyan-400">
                {currentFontSize}px
              </span>
              <button
                type="button"
                onClick={handleIncreaseFontSize}
                className="p-1 text-muted-token hover:text-primary hover:surface-card rounded-lg transition-colors cursor-pointer"
                title={t('headerFontIncreaseTitle')}
              >
                <span className="font-bold text-xs">A+</span>
              </button>
            </div>
          </div>

          {/* Quick Actions (Refresh & Expand/Collapse) */}
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => {
                if (viewMode === 'feed') {
                  feed.fetchPosts(undefined, { forceRefresh: true });
                } else if (viewMode === 'curation') {
                  curation.fetchCurationFeed();
                }
                setShowQuickPanel(false);
              }}
              className="flex-1 py-2 surface-card hover:surface-card-hover text-primary border border-token rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <RefreshCw
                size={14}
                className={cn((feed.loading || curation.isCurationLoading) && 'animate-spin text-cyan-400')}
              />
              <span>{t('refresh')}</span>
            </button>

            {(viewMode === 'feed' || viewMode === 'curation') && (
              <button
                type="button"
                onClick={() => {
                  const postList = viewMode === 'feed' ? feed.displayedPosts : curation.curationPosts;
                  if (expandedPosts.size > 0) {
                    setExpandedPosts(new Set());
                  } else {
                    setExpandedPosts(new Set(postList.map((p) => `${p.author}/${p.permlink}`)));
                  }
                }}
                className="px-3 py-2 surface-card hover:surface-card-hover text-secondary border border-token rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                {expandedPosts.size > 0 ? t('collapseAll') : t('expandAll')}
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
