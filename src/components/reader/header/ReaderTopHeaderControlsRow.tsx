import React, { useState } from 'react';
import {
  Search,
  UserCheck,
  LogOut,
  ThumbsUp,
  Settings,
  Plus,
  X,
  Layers,
} from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../../../lib/utils';
import { ReaderConfig, AuthType } from '../../../types';
import { AccountSelector } from '../../common/AccountSelector';
import { useUpvoteEstimate } from '../../../hooks/reader/useUpvoteEstimate';
import { formatUsdVoteValue, formatSteemVoteValue } from '../../../services/steem/voteCalculatorService';

interface ReaderTopHeaderControlsRowProps {
  searchTag: string;
  setSearchTag: (tag: string) => void;
  handleSearch: () => void;
  fetchPosts: (customTag?: string, options?: { forceRefresh?: boolean }) => void;
  fetchFavoriteCorePosts?: () => void;
  config?: ReaderConfig;
  setConfig?: React.Dispatch<React.SetStateAction<ReaderConfig>>;
  currentUser?: string | null;
  onUserUpdate?: (user: string) => void;
  authType?: AuthType | 'VAULT';
  keychainAccounts: string[];
  vaultAccounts: string[];
  onSelectAccount?: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
  onAddKeychainAccount?: (user: string) => void;
  onOpenVaultManager?: () => void;
  selectedVaultUser?: string;
  currentFontSize: number;
  handleDecreaseFontSize: () => void;
  handleIncreaseFontSize: () => void;
  voteWeight: number;
  setVoteWeight: (w: number) => void;
  t: (key: any) => string;
}

export const ReaderTopHeaderControlsRow: React.FC<ReaderTopHeaderControlsRowProps> = ({
  searchTag,
  setSearchTag,
  handleSearch,
  fetchPosts,
  fetchFavoriteCorePosts,
  config,
  setConfig,
  currentUser,
  onUserUpdate,
  authType,
  keychainAccounts,
  vaultAccounts,
  onSelectAccount,
  onAddKeychainAccount,
  onOpenVaultManager,
  selectedVaultUser,
  currentFontSize,
  handleDecreaseFontSize,
  handleIncreaseFontSize,
  voteWeight,
  setVoteWeight,
  t,
}) => {
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [isEditingTags, setIsEditingTags] = useState(false);

  const effectiveAccount = authType === 'VAULT' ? (selectedVaultUser || currentUser) : currentUser;
  const voteEstimate = useUpvoteEstimate(effectiveAccount, voteWeight);

  const handleAddNewTag = () => {
    const parsed = Array.from(
      new Set(
        newTagInput
          .split(/[\s,#]+/)
          .map((s) => s.trim().replace(/^[#@]+/, '').toLowerCase())
          .filter(Boolean)
      )
    );
    if (parsed.length > 0 && config && setConfig) {
      const merged = Array.from(new Set([...(config.favoriteTags || []), ...parsed]));
      setConfig((c) => ({
        ...c,
        favoriteTags: merged,
      }));
      const joined = parsed.join(' ');
      setSearchTag(joined);
      fetchPosts(joined);
    }
    setNewTagInput('');
    setIsAddingTag(false);
  };

  const handleRemoveFavoriteTag = (tagToRemove: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (config && setConfig) {
      setConfig((c) => ({
        ...c,
        favoriteTags: (c.favoriteTags || []).filter((tag) => tag !== tagToRemove),
      }));
    }
  };

  return (
    <motion.div
      key="reader-header-collapsible"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="overflow-hidden"
    >
      <div className="p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 flex-1 min-w-0">
          <div className="relative flex-1 max-w-xs sm:max-w-sm shrink-0">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-token"
              size={16}
            />
            <input
              type="text"
              value={searchTag || ''}
              onChange={(e) => setSearchTag(e.target.value)}
              placeholder={t('tagSearchPlaceholder')}
              className="w-full surface-input border rounded-xl py-1.5 pl-9 pr-8 text-xs focus:ring-2 focus:ring-cyan-500/50 focus:border-[var(--border-focus)] outline-none transition-all placeholder:text-[var(--text-muted)]"
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            {searchTag && (
              <button
                type="button"
                onClick={() => {
                  setSearchTag('');
                  fetchPosts('');
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-token hover:text-primary cursor-pointer"
                title={t('clear')}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {config && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 max-w-full">
              {(config.favoriteTags || []).length > 1 && fetchFavoriteCorePosts && (() => {
                const favsJoined = (config.favoriteTags || []).map((ft) => ft.replace(/^[#@]+/, '').toLowerCase()).join(' ');
                const isCoreActive = (searchTag || '').trim().toLowerCase() === favsJoined;
                return (
                  <button
                    type="button"
                    onClick={fetchFavoriteCorePosts}
                    title={t('loadAllFavoriteTagsTitle')}
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all shrink-0 border flex items-center gap-1 cursor-pointer',
                      isCoreActive
                        ? 'bg-amber-500/20 text-amber-400 border-amber-500/50 shadow-sm'
                        : 'bg-[var(--bg-card)]/80 text-amber-400/90 border-amber-500/30 hover:bg-amber-500/15 hover:border-amber-500/50'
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
                  <div
                    key={tag}
                    className={cn(
                      'flex items-center rounded-full text-[11px] font-medium transition-all shrink-0 border',
                      isActive
                        ? 'bg-[rgb(var(--accent-color)/0.16)] text-cyan-400 border-[rgb(var(--accent-color)/0.5)] shadow-sm'
                        : 'bg-[var(--bg-card)]/80 text-muted-token border-subtle-token hover:text-primary hover:surface-card hover:border-token'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTag(cleanTag);
                        fetchPosts(cleanTag);
                      }}
                      className="px-2.5 py-1 flex items-center gap-1 cursor-pointer"
                    >
                      <span className="opacity-50 text-[10px]">#</span>
                      <span>{cleanTag}</span>
                    </button>
                    {isEditingTags && (
                      <button
                        type="button"
                        onClick={(e) => handleRemoveFavoriteTag(tag, e)}
                        className="pr-2 text-muted-token hover:text-red-400 cursor-pointer"
                        title={t('delete')}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                );
              })}

              {isAddingTag ? (
                <div className="flex items-center gap-1 surface-card border border-[var(--border-focus)]/60 rounded-full px-2 py-0.5 shrink-0">
                  <span className="text-muted-token text-[10px]">#</span>
                  <input
                    autoFocus
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddNewTag();
                      if (e.key === 'Escape') setIsAddingTag(false);
                    }}
                    onBlur={handleAddNewTag}
                    placeholder={t('tagSearchPlaceholder')}
                    className="bg-transparent text-[11px] text-cyan-400 outline-none w-20"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsAddingTag(true)}
                    className="flex items-center gap-1 px-2 py-1 rounded-full text-[11px] text-muted-token hover:text-cyan-400 bg-[var(--bg-card)]/50 hover:surface-card border border-dashed border-token hover:border-focus-token transition-colors cursor-pointer"
                    title={t('addTag')}
                  >
                    <Plus size={12} />
                    <span>{t('addTag')}</span>
                  </button>
                  {(config.favoriteTags || []).length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIsEditingTags(!isEditingTags)}
                      className={cn(
                        'p-1 rounded-full text-muted-token hover:text-primary border border-transparent transition-colors cursor-pointer',
                        isEditingTags && 'text-cyan-400 bg-[rgb(var(--accent-color)/0.14)] border-[rgb(var(--accent-color)/0.4)]'
                      )}
                      title={t('editTags')}
                    >
                      <Settings size={12} />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          {onSelectAccount ? (
            <AccountSelector
              authType={authType || 'KEYCHAIN'}
              currentUsername={currentUser || ''}
              selectedVaultUser={selectedVaultUser || ''}
              keychainAccounts={keychainAccounts}
              vaultAccounts={vaultAccounts}
              onSelectAccount={onSelectAccount}
              onAddKeychainAccount={onAddKeychainAccount}
              onOpenVaultManager={onOpenVaultManager}
              t={t}
            />
          ) : onUserUpdate ? (
            <div className="flex items-center surface-card rounded-lg border border-token overflow-hidden h-[34px]">
              {currentUser ? (
                <>
                  <div className="px-2 text-[10px] text-cyan-400 font-bold flex items-center gap-1">
                    <UserCheck size={16} />
                    <span className="truncate max-w-[80px]">
                      {currentUser}
                    </span>
                  </div>
                  <button
                    onClick={() => onUserUpdate('')}
                    className="p-2 hover:surface-card-hover text-muted-token hover:text-red-400 transition-colors border-l border-token"
                    title={t('changeAccount')}
                  >
                    <LogOut size={18} />
                  </button>
                </>
              ) : (
                <>
                  <div className="px-2 text-[10px] text-muted-token font-bold uppercase">
                    Guest
                  </div>
                  <input
                    type="text"
                    placeholder={t('usernamePlaceholder')}
                    className="bg-transparent border-none outline-none px-2 text-xs w-24 text-cyan-400 placeholder:text-[var(--text-muted)]"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        onUserUpdate((e.target as HTMLInputElement).value);
                      }
                    }}
                    onBlur={(e) => {
                      if (e.target.value) onUserUpdate(e.target.value);
                    }}
                  />
                </>
              )}
            </div>
          ) : null}

          <div className="flex items-center gap-1.5 p-1 surface-card rounded-lg border border-token">
            <button
              onClick={handleDecreaseFontSize}
              className="p-1 px-2 hover:surface-card-hover rounded transition-colors text-xs font-bold"
            >
              A-
            </button>
            <div className="w-10 text-center text-[10px] font-mono text-muted-token border-x border-token">
              {currentFontSize}px
            </div>
            <button
              onClick={handleIncreaseFontSize}
              className="p-1 px-2 hover:surface-card-hover rounded transition-colors text-xs font-bold"
            >
              A+
            </button>
          </div>

          <div
            className="flex items-center gap-2 px-3 py-1 surface-card rounded-lg border border-token h-[34px]"
            title={
              voteEstimate
                ? `${t('voteEstimateLabel')}: ${formatUsdVoteValue(voteEstimate.usdValue)} (${formatSteemVoteValue(voteEstimate.steemValue)} STEEM) • VP ${voteEstimate.votingPowerPct.toFixed(1)}% • ${voteEstimate.effectiveSp.toFixed(0)} SP`
                : t('voteEstimateLabel')
            }
          >
            <ThumbsUp size={18} className="text-cyan-400 shrink-0" />
            <input
              type="range"
              min="100"
              max="10000"
              step="100"
              value={voteWeight}
              onChange={(e) => setVoteWeight(parseInt(e.target.value))}
              className="w-16 h-1 accent-cyan-500"
            />
            <span className="text-[10px] font-mono text-cyan-400 min-w-[2rem] text-right tabular-nums">
              {(voteWeight / 100).toFixed(0)}%
            </span>
            {voteEstimate && (
              <span className="text-[10px] font-mono text-emerald-400 border-l border-token pl-2 whitespace-nowrap tabular-nums">
                {formatUsdVoteValue(voteEstimate.usdValue)}
                <span className="hidden lg:inline opacity-75"> · {formatSteemVoteValue(voteEstimate.steemValue)} S</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
