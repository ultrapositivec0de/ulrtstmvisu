import React, { useState } from 'react';
import {
  Hash,
  Wifi,
  Plus,
  X,
  Layout,
  BookOpen,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { ReaderConfig } from '../../../types';
import { parseTagsInput } from '../../../hooks/reader/useReaderFeedData';
import { ReadabilityControls } from '../../accessibility/ReadabilityControls';

const RPC_BATCH_OPTIONS = [15, 25, 50, 100];

interface ReaderSettingsScopeAndUiSectionProps {
  config: ReaderConfig;
  setConfig: React.Dispatch<React.SetStateAction<ReaderConfig>>;
  t: (key: any) => string;
}

export const ReaderSettingsScopeAndUiSection: React.FC<ReaderSettingsScopeAndUiSectionProps> = ({
  config,
  setConfig,
  t,
}) => {
  const [newFavTag, setNewFavTag] = useState('');

  const handleAddFavTag = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseTagsInput(newFavTag);
    if (parsed.length === 0) return;
    setConfig((prev) => ({
      ...prev,
      favoriteTags: Array.from(new Set([...(prev.favoriteTags || []), ...parsed])),
    }));
    setNewFavTag('');
  };

  const handleRemoveFavTag = (tagToRemove: string) => {
    setConfig((prev) => ({
      ...prev,
      favoriteTags: (prev.favoriteTags || []).filter((tag) => tag !== tagToRemove),
    }));
  };

  return (
    <>
      {/* Section 1: Feed Scope Parameters */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-400">
          <Layout size={15} />
          <span>{t('settingsSectionFeed')}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-[var(--bg-card)]/40 rounded-xl border border-subtle-token">
          <div className="space-y-2">
            <label className="text-sm font-medium text-secondary">
              {t('limitPerUser')}
            </label>
            <div className="flex items-center gap-3 min-h-[44px]">
              <input
                type="range"
                min="1"
                max="20"
                value={config.limitPerUser ?? 5}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    limitPerUser: parseInt(e.target.value, 10),
                  }))
                }
                className="flex-1 accent-cyan-500"
              />
              <span className="text-sm font-mono tabular-nums text-cyan-400 w-8 text-right">
                {config.limitPerUser ?? 5}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-secondary">
              {t('periodDays')}
            </label>
            <div className="flex items-center gap-3 min-h-[44px]">
              <input
                type="range"
                min="1"
                max="180"
                value={config.daysLimit ?? 7}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    daysLimit: parseInt(e.target.value, 10),
                  }))
                }
                className="flex-1 accent-cyan-500"
              />
              <span className="text-sm font-mono tabular-nums text-cyan-400 min-w-[3rem] text-right">
                {config.daysLimit}
              </span>
            </div>
          </div>
        </div>

        {/* Load Feed Without Tag Mode */}
        <div className="flex items-center gap-4 p-4 bg-[var(--bg-card)]/50 rounded-xl border border-subtle-token">
          <div className="flex-1">
            <h4 className="font-bold flex items-center gap-2">
              {t('loadFeedWithoutTag')}
            </h4>
            <p className="text-xs text-muted-token">
              {t('loadFeedWithoutTagDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setConfig((c) => ({
                ...c,
                loadFeedWithoutTag: !c.loadFeedWithoutTag,
              }))
            }
            className={cn(
              'w-12 h-7 rounded-full transition-all relative shrink-0 cursor-pointer',
              config.loadFeedWithoutTag ? 'bg-cyan-500' : 'surface-card-hover',
            )}
          >
            <div
              className={cn(
                'absolute top-1 size-5 bg-[var(--switch-thumb)] rounded-full transition-all',
                config.loadFeedWithoutTag ? 'left-6' : 'left-1',
              )}
            />
          </button>
        </div>
      </section>

      {/* Section 2: Reading Display & UI Options (Zero RPC needed) */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-token">
          <BookOpen size={15} className="text-cyan-400" />
          <span>{t('settingsSectionReadingUi')}</span>
        </div>

        <div className="p-4 bg-[var(--bg-card)]/50 rounded-xl border border-subtle-token space-y-2">
          <label className="text-sm font-medium text-secondary">
            {t('contentWidth')}
          </label>
          <div className="flex items-center gap-3 min-h-[44px]">
            <input
              type="range"
              min="400"
              max="1400"
              step="50"
              value={config.contentWidth ?? 800}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  contentWidth: parseInt(e.target.value, 10),
                }))
              }
              className="flex-1 accent-cyan-500"
            />
            <span className="text-sm font-mono tabular-nums text-cyan-400 w-16 text-right">
              {config.contentWidth}px
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex items-center gap-4 p-4 bg-[var(--bg-card)]/50 rounded-xl border border-subtle-token">
            <div className="flex-1">
              <h4 className="font-bold">{t('loadImages')}</h4>
              <p className="text-xs text-muted-token">{t('loadImagesDesc')}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setConfig((c) => ({ ...c, loadImages: !c.loadImages }))
              }
              className={cn(
                'w-12 h-7 rounded-full transition-all relative shrink-0 cursor-pointer',
                config.loadImages !== false ? 'bg-cyan-500' : 'surface-card-hover',
              )}
            >
              <div
                className={cn(
                  'absolute top-1 left-1 bg-[var(--switch-thumb)] size-5 rounded-full transition-all shadow',
                  config.loadImages !== false && 'translate-x-5',
                )}
              />
            </button>
          </div>

          <div className="flex items-center gap-4 p-4 bg-[var(--bg-card)]/50 rounded-xl border border-subtle-token">
            <div className="flex-1">
              <h4 className="font-bold">{t('autoLoadComments')}</h4>
              <p className="text-xs text-muted-token">
                {t('autoLoadCommentsDesc')}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setConfig((c) => ({
                  ...c,
                  autoLoadComments: !c.autoLoadComments,
                }))
              }
              className={cn(
                'w-12 h-7 rounded-full transition-all relative shrink-0 cursor-pointer',
                config.autoLoadComments ? 'bg-cyan-500' : 'surface-card-hover',
              )}
            >
              <div
                className={cn(
                  'absolute top-1 left-1 bg-[var(--switch-thumb)] size-5 rounded-full transition-all shadow',
                  config.autoLoadComments && 'translate-x-5',
                )}
              />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 p-4 bg-[var(--bg-card)]/50 rounded-xl border border-subtle-token">
          <div className="flex-1">
            <h4 className="font-bold">{t('autoLoadProfileOnTab')}</h4>
            <p className="text-xs text-muted-token">
              {t('autoLoadProfileOnTabDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setConfig((c) => ({
                ...c,
                autoLoadProfileOnTab: c.autoLoadProfileOnTab === false,
              }))
            }
            className={cn(
              'w-12 h-7 rounded-full transition-all relative shrink-0 cursor-pointer',
              config.autoLoadProfileOnTab !== false ? 'bg-cyan-500' : 'surface-card-hover',
            )}
          >
            <div
              className={cn(
                'absolute top-1 left-1 bg-[var(--switch-thumb)] size-5 rounded-full transition-all shadow',
                config.autoLoadProfileOnTab !== false && 'translate-x-5',
              )}
            />
          </button>
        </div>

        <ReadabilityControls compact t={t} />
      </section>

      {/* Section 3: Network & Slow Internet Tuning */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
          <Wifi size={15} />
          <span>{t('settingsSectionNetwork')}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-[var(--bg-card)]/40 rounded-xl border border-subtle-token">
          <div className="space-y-2">
            <label className="text-sm font-medium text-secondary">
              {t('rpcTimeoutSetting')}
            </label>
            <div className="flex items-center gap-3 min-h-[44px]">
              <input
                type="range"
                min="15"
                max="90"
                step="5"
                value={config.rpcTimeoutSec || 30}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    rpcTimeoutSec: parseInt(e.target.value, 10),
                  }))
                }
                className="flex-1 accent-amber-500"
              />
              <span className="text-sm font-mono tabular-nums text-amber-400 w-10 text-right">
                {config.rpcTimeoutSec || 30}s
              </span>
            </div>
            <p className="text-[11px] text-muted-token">{t('rpcTimeoutSettingDesc')}</p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-secondary">
              {t('rpcBatchSizeSetting')}
            </label>
            <div className="flex items-center gap-2 min-h-[44px]">
              {RPC_BATCH_OPTIONS.map((size) => {
                const active = (config.rpcBatchSize || 25) === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() =>
                      setConfig((c) => ({
                        ...c,
                        rpcBatchSize: size,
                      }))
                    }
                    className={cn(
                      'flex-1 min-h-[44px] rounded-xl border text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer',
                      active
                        ? 'bg-amber-500/20 text-amber-400 border-amber-500/50'
                        : 'bg-[var(--bg-sidebar)]/70 text-muted-token border-token hover:text-primary',
                    )}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-token">{t('rpcBatchSizeSettingDesc')}</p>
          </div>
        </div>
      </section>

      {/* Section 4: Favorite Quick Tags Management */}
      <div className="flex flex-col gap-4 p-4 bg-[var(--bg-card)]/50 rounded-xl border border-subtle-token">
        <div>
          <h4 className="font-bold flex items-center gap-2">
            <Hash size={18} className="text-cyan-400" />
            {t('favoriteTags')}
          </h4>
          <p className="text-xs text-muted-token mt-0.5">
            {t('editTags')}
          </p>
        </div>

        <form onSubmit={handleAddFavTag} className="flex items-center gap-2">
          <div className="relative flex-1">
            <Hash className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-token" size={14} />
            <input
              type="text"
              value={newFavTag ?? ''}
              onChange={(e) => setNewFavTag(e.target.value)}
              placeholder={t('addTag')}
              className="w-full min-h-[44px] sm:min-h-[38px] surface-input border rounded-lg pl-8 pr-3 py-1.5 text-xs placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-focus)]"
            />
          </div>
          <button
            type="submit"
            disabled={!newFavTag.trim()}
            className="min-h-[44px] sm:min-h-[38px] px-4 py-1.5 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-on-accent rounded-lg text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>{t('addTag')}</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {(!config.favoriteTags || config.favoriteTags.length === 0) ? (
            <span className="text-xs text-muted-token italic">—</span>
          ) : (
            config.favoriteTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium surface-card border border-token text-secondary"
              >
                <Hash size={12} className="text-cyan-400" />
                <span>{tag}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveFavTag(tag)}
                  className="text-muted-token hover:text-red-400 transition-colors p-0.5 cursor-pointer"
                  title={t('removeTagTitle')}
                >
                  <X size={12} />
                </button>
              </span>
            ))
          )}
        </div>
      </div>
    </>
  );
};
