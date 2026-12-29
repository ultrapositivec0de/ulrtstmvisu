import React from 'react';
import {
  Layout,
  Briefcase,
  Settings,
  ChevronUp,
  ChevronDown,
  RefreshCw,
  Hash,
  BellRing,
  Inbox,
  User,
  Wallet,
} from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { SteemPost, ReaderConfig, AuthType } from '../../types';
import { useReaderStore } from '../../store/readerStore';
import { useModalStore } from '../../stores/useModalStore';
import { ReaderTopHeaderControlsRow } from './header/ReaderTopHeaderControlsRow';

export interface ReaderTopHeaderProps {
  isReaderHeaderOpen: boolean;
  setIsReaderHeaderOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  searchTag: string;
  setSearchTag: (tag: string) => void;
  handleSearch: () => void;
  currentUser?: string | null;
  onUserUpdate?: (user: string) => void;
  authType?: AuthType | 'VAULT';
  keychainAccounts?: string[];
  vaultAccounts?: string[];
  onSelectAccount?: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
  onAddKeychainAccount?: (user: string) => void;
  onOpenVaultManager?: () => void;
  selectedVaultUser?: string;
  currentFontSize: number;
  handleDecreaseFontSize: () => void;
  handleIncreaseFontSize: () => void;
  voteWeight: number;
  setVoteWeight: (w: number) => void;
  viewMode: 'feed' | 'curation' | 'profile' | 'settings';
  setViewMode: (mode: 'feed' | 'curation' | 'profile' | 'settings') => void;
  posts: SteemPost[];
  curationPosts: any[];
  setExpandedPosts: (posts: Set<string>) => void;
  fetchPosts: (customTag?: string, options?: { forceRefresh?: boolean }) => void;
  fetchFavoriteCorePosts?: () => void;
  loading: boolean;
  curationTagInput: string;
  setCurationTagInput: (val: string) => void;
  fetchCurationFeed: (tag: string) => void;
  isCurationLoading: boolean;
  autoShowInbox?: boolean;
  toggleAutoShowInbox: () => void;
  showInbox: boolean;
  setShowInbox: (show: boolean | ((prev: boolean) => boolean)) => void;
  hasUnreadInbox: boolean;
  showMobileBottomBar?: boolean;
  isMobileLayout?: boolean;
  config?: ReaderConfig;
  setConfig?: React.Dispatch<React.SetStateAction<ReaderConfig>>;
  t: (key: any) => string;
}

export const ReaderTopHeader: React.FC<ReaderTopHeaderProps> = React.memo(({
  isReaderHeaderOpen,
  setIsReaderHeaderOpen,
  searchTag,
  setSearchTag,
  handleSearch,
  currentUser,
  onUserUpdate,
  authType,
  keychainAccounts = [],
  vaultAccounts = [],
  onSelectAccount,
  onAddKeychainAccount,
  onOpenVaultManager,
  selectedVaultUser,
  currentFontSize,
  handleDecreaseFontSize,
  handleIncreaseFontSize,
  voteWeight,
  setVoteWeight,
  viewMode,
  setViewMode,
  posts,
  curationPosts,
  setExpandedPosts,
  fetchPosts,
  fetchFavoriteCorePosts,
  loading,
  curationTagInput,
  setCurationTagInput,
  fetchCurationFeed,
  isCurationLoading,
  autoShowInbox,
  toggleAutoShowInbox,
  showInbox,
  setShowInbox,
  hasUnreadInbox,
  showMobileBottomBar,
  isMobileLayout,
  config,
  setConfig,
  t,
}) => {
  return (
    <div className={cn('border-b border-[var(--border-color)] bg-[var(--bg-card)]', (showMobileBottomBar || isMobileLayout) && 'hidden')}>
      <AnimatePresence initial={false}>
        {isReaderHeaderOpen && (
          <ReaderTopHeaderControlsRow
            searchTag={searchTag}
            setSearchTag={setSearchTag}
            handleSearch={handleSearch}
            fetchPosts={fetchPosts}
            fetchFavoriteCorePosts={fetchFavoriteCorePosts}
            config={config}
            setConfig={setConfig}
            currentUser={currentUser}
            onUserUpdate={onUserUpdate}
            authType={authType}
            keychainAccounts={keychainAccounts}
            vaultAccounts={vaultAccounts}
            onSelectAccount={onSelectAccount}
            onAddKeychainAccount={onAddKeychainAccount}
            onOpenVaultManager={onOpenVaultManager}
            selectedVaultUser={selectedVaultUser}
            currentFontSize={currentFontSize}
            handleDecreaseFontSize={handleDecreaseFontSize}
            handleIncreaseFontSize={handleIncreaseFontSize}
            voteWeight={voteWeight}
            setVoteWeight={setVoteWeight}
            t={t}
          />
        )}
      </AnimatePresence>

      <div className="px-2 sm:px-4 py-2 flex items-center justify-between gap-2 sm:gap-4 overflow-x-auto custom-scrollbar scroll-smooth bg-[var(--bg-sidebar)]/90 border-t border-token shadow-inner">
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={() => setViewMode('feed')}
            className={cn(
              'px-2.5 sm:px-4 py-1.5 rounded-xl transition-all text-xs font-bold flex items-center gap-1.5 sm:gap-2 border shrink-0',
              viewMode === 'feed'
                ? 'border-[rgb(var(--accent-color)/0.6)] text-cyan-400 bg-[rgb(var(--accent-color)/0.15)] shadow-sm'
                : 'border-token bg-[var(--bg-card)]/40 text-secondary hover:text-primary hover:surface-card'
            )}
          >
            <Layout size={17} className={cn(viewMode === 'feed' ? 'text-cyan-400' : 'text-muted-token')} />
            <span className="text-[11px] sm:text-xs">{t('feed')}</span>
          </button>
          <button
            onClick={() => {
              setViewMode('curation');
            }}
            className={cn(
              'px-2.5 sm:px-4 py-1.5 rounded-xl transition-all text-xs font-bold flex items-center gap-1.5 sm:gap-2 border shrink-0',
              viewMode === 'curation'
                ? 'border-purple-500/60 text-purple-400 bg-purple-500/15 shadow-sm'
                : 'border-token bg-[var(--bg-card)]/40 text-secondary hover:text-primary hover:surface-card'
            )}
          >
            <Briefcase size={17} className={cn(viewMode === 'curation' ? 'text-purple-400' : 'text-muted-token')} />
            <span className="hidden lg:inline">{t('curationDashboard')}</span>
            <span className="inline lg:hidden text-[11px] sm:text-xs">{t('curation')}</span>
          </button>
          <button
            onClick={() => {
              useReaderStore.getState().openProfile(currentUser || null);
            }}
            className={cn(
              'px-2.5 sm:px-4 py-1.5 rounded-xl transition-all text-xs font-bold flex items-center gap-1.5 sm:gap-2 border shrink-0 whitespace-nowrap',
              viewMode === 'profile'
                ? 'border-emerald-500/60 text-emerald-400 bg-emerald-500/15 shadow-sm'
                : 'border-token bg-[var(--bg-card)]/40 text-secondary hover:text-primary hover:surface-card'
            )}
          >
            <User size={17} className={cn(viewMode === 'profile' ? 'text-emerald-400' : 'text-muted-token')} />
            <span className="text-[11px] sm:text-xs">{t('readerNavProfile')}</span>
          </button>
          <button
            onClick={() => {
              setViewMode('settings');
            }}
            className={cn(
              'px-2.5 sm:px-4 py-1.5 rounded-xl transition-all text-xs font-bold flex items-center gap-1.5 sm:gap-2 border shrink-0',
              viewMode === 'settings'
                ? 'border-[rgb(var(--accent-color)/0.5)] text-primary surface-card-hover shadow-sm'
                : 'border-token bg-[var(--bg-card)]/40 text-secondary hover:text-primary hover:surface-card'
            )}
          >
            <Settings size={17} className={cn(viewMode === 'settings' ? 'text-cyan-400' : 'text-muted-token')} />
            <span className="text-[11px] sm:text-xs">{t('settings')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              useModalStore.getState().setActiveModal('hiddenWallet');
            }}
            className="px-2.5 sm:px-4 py-1.5 rounded-xl transition-all text-xs font-bold flex items-center gap-1.5 sm:gap-2 border shrink-0 border-token bg-[var(--bg-card)]/40 text-secondary hover:text-primary hover:surface-card cursor-pointer"
            title={t('wallet')}
          >
            <Wallet size={17} className="text-amber-400 shrink-0" />
            <span className="text-[11px] sm:text-xs">{t('wallet')}</span>
          </button>

          <button
            onClick={() => setIsReaderHeaderOpen(!isReaderHeaderOpen)}
            className={cn(
              'ml-0.5 px-2 h-8 flex items-center justify-center rounded-xl border transition-colors shrink-0',
              isReaderHeaderOpen
                ? 'bg-[rgb(var(--accent-color)/0.15)] border-[rgb(var(--accent-color)/0.4)] text-cyan-400'
                : 'bg-[var(--bg-card)]/60 border-subtle-token text-secondary hover:text-primary hover:surface-card'
            )}
            title={isReaderHeaderOpen ? t('collapseHeader') : t('expandHeader')}
          >
            {isReaderHeaderOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 ml-auto pl-2 border-l border-subtle-token">
          {(viewMode === 'feed' || viewMode === 'curation') && (
            <div className="flex items-center gap-0.5 bg-[var(--bg-card)]/80 rounded-xl border border-subtle-token p-0.5 shrink-0">
              <button
                onClick={() => {
                  const postList = viewMode === 'feed' ? posts : curationPosts;
                  setExpandedPosts(new Set(postList.map((p) => `${p.author}/${p.permlink}`)));
                }}
                className="px-2 py-1 surface-card hover:surface-card-hover text-secondary hover:text-primary rounded-lg text-[10px] font-bold transition-colors flex items-center gap-1"
                title={t('expandAll')}
              >
                <ChevronDown size={16} className="text-cyan-400" />
                <span className="hidden md:inline">Expand All</span>
              </button>
              <div className="w-px h-3.5 bg-[var(--border-subtle)] mx-0.5" />
              <button
                onClick={() => setExpandedPosts(new Set())}
                className="px-2 py-1 surface-card hover:surface-card-hover text-secondary hover:text-primary rounded-lg text-[10px] font-bold transition-colors flex items-center gap-1"
                title={t('collapseAll')}
              >
                <ChevronUp size={16} className="text-muted-token" />
                <span className="hidden md:inline">Collapse All</span>
              </button>
            </div>
          )}

          {viewMode === 'feed' && (
            <button
              onClick={() => fetchPosts(undefined, { forceRefresh: true })}
              disabled={loading}
              className="p-1.5 bg-[var(--bg-card)]/60 border border-subtle-token text-secondary hover:surface-card rounded-xl hover:text-primary transition-colors shrink-0"
            >
              <RefreshCw
                size={18}
                className={cn(loading && 'animate-spin text-cyan-400')}
              />
            </button>
          )}

          {viewMode === 'curation' && (
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center gap-1 surface-card rounded-xl px-2.5 py-1 border border-token">
                <Hash size={15} className="text-purple-400" />
                <input
                  className="bg-transparent border-none outline-none text-xs text-primary p-0.5 w-24 placeholder:text-[var(--text-muted)]"
                  value={curationTagInput || ''}
                  onChange={(e) => setCurationTagInput(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === 'Enter' && fetchCurationFeed(curationTagInput.trim())
                  }
                  placeholder="#hive-145157"
                />
              </div>
              <button
                onClick={() => fetchCurationFeed(curationTagInput.trim())}
                disabled={isCurationLoading}
                className="p-1.5 bg-[var(--bg-card)]/60 text-secondary hover:surface-card rounded-xl transition-all border border-subtle-token"
              >
                <RefreshCw
                  size={18}
                  className={cn(isCurationLoading && 'animate-spin text-purple-400')}
                />
              </button>
            </div>
          )}

          <div className="w-px h-4 bg-[var(--border-subtle)] shrink-0" />
          <button
            onClick={toggleAutoShowInbox}
            className={cn(
              'px-2.5 py-1.5 flex items-center gap-1.5 rounded-xl text-[10px] font-bold transition-all border shrink-0',
              autoShowInbox
                ? 'bg-[rgb(var(--accent-color)/0.16)] text-cyan-400 border-[rgb(var(--accent-color)/0.4)]'
                : 'bg-[var(--bg-card)]/60 text-secondary border-subtle-token hover:surface-card'
            )}
            title={t('autoShowInboxTitle')}
          >
            <BellRing size={15} className={cn(autoShowInbox ? 'text-cyan-400' : 'opacity-60')} />
            <span className="hidden sm:inline">Auto-Inbox: {autoShowInbox ? 'ON' : 'OFF'}</span>
          </button>
          <button
            onClick={() => setShowInbox(!showInbox)}
            className={cn(
              'p-1.5 rounded-xl transition-colors relative border shrink-0',
              showInbox
                ? 'bg-[rgb(var(--accent-color)/0.15)] text-cyan-400 border-[rgb(var(--accent-color)/0.4)]'
                : 'bg-[var(--bg-card)]/60 border-subtle-token text-secondary hover:surface-card hover:text-primary'
            )}
          >
            <Inbox size={18} />
            {hasUnreadInbox && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-lime-400 shadow-[0_0_8px_rgba(163,230,53,0.8)] rounded-full animate-pulse" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
});

ReaderTopHeader.displayName = 'ReaderTopHeader';
export default ReaderTopHeader;
