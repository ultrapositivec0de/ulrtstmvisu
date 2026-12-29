import React from 'react';
import { Trash2, RefreshCw, FolderOpen, Shield, Database } from 'lucide-react';
import {
  type CacheBreakdown,
  type CacheClearSelection,
  formatBytesCompact,
} from '../../../services/cacheManagerService';

export interface SettingsCacheSectionProps {
  cacheSelection: CacheClearSelection;
  setCacheSelection: React.Dispatch<React.SetStateAction<CacheClearSelection>>;
  cacheBreakdown: CacheBreakdown | null;
  isScanningCache: boolean;
  isClearingCache: boolean;
  setIsClearingCache: React.Dispatch<React.SetStateAction<boolean>>;
  refreshCacheStats: () => Promise<void>;
  handleClearCache: (selection?: CacheClearSelection, nativePaths?: string[]) => Promise<boolean> | void;
  t: (key: any) => string;
}

export const SettingsCacheSection: React.FC<SettingsCacheSectionProps> = ({
  cacheSelection,
  setCacheSelection,
  cacheBreakdown,
  isScanningCache,
  isClearingCache,
  setIsClearingCache,
  refreshCacheStats,
  handleClearCache,
  t,
}) => {
  const emptyStatLabel = isScanningCache ? '...' : '—';
  const categories = [
    {
      key: 'feedCache' as const,
      label: t('cacheCategoryFeed'),
      desc: t('cacheCategoryFeedDesc'),
      stat: cacheBreakdown ? `${cacheBreakdown.feedCache.count} · ${formatBytesCompact(cacheBreakdown.feedCache.bytes)}` : emptyStatLabel,
    },
    {
      key: 'profileCache' as const,
      label: t('cacheCategoryProfile'),
      desc: t('cacheCategoryProfileDesc'),
      stat: cacheBreakdown ? `${cacheBreakdown.profileCache.count} · ${formatBytesCompact(cacheBreakdown.profileCache.bytes)}` : emptyStatLabel,
    },
    {
      key: 'curationAndInbox' as const,
      label: t('cacheCategoryCuration'),
      desc: t('cacheCategoryCurationDesc'),
      stat: cacheBreakdown ? `${cacheBreakdown.curationAndInbox.count} · ${formatBytesCompact(cacheBreakdown.curationAndInbox.bytes)}` : emptyStatLabel,
    },
    {
      key: 'tempServiceData' as const,
      label: t('cacheCategoryTempService'),
      desc: t('cacheCategoryTempServiceDesc'),
      stat: cacheBreakdown ? `${cacheBreakdown.tempServiceData.count} · ${formatBytesCompact(cacheBreakdown.tempServiceData.bytes)}` : emptyStatLabel,
    },
    {
      key: 'pinnedPosts' as const,
      label: t('cacheCategoryPinned'),
      desc: t('cacheCategoryPinnedDesc'),
      stat: cacheBreakdown ? `${cacheBreakdown.pinnedPosts.count} · ${formatBytesCompact(cacheBreakdown.pinnedPosts.bytes)}` : emptyStatLabel,
    },
    {
      key: 'imageBlobs' as const,
      label: t('cacheCategoryImageBlobs'),
      desc: t('cacheCategoryImageBlobsDesc'),
      stat: cacheBreakdown ? `${cacheBreakdown.imageBlobs.blobCount} · ${formatBytesCompact(cacheBreakdown.imageBlobs.bytes)}` : emptyStatLabel,
    },
    {
      key: 'stockAndSw' as const,
      label: t('cacheCategoryStockSw'),
      desc: t('cacheCategoryStockSwDesc'),
      stat: cacheBreakdown ? `${cacheBreakdown.stockAndSw.count} · ${formatBytesCompact(cacheBreakdown.stockAndSw.bytes)}` : emptyStatLabel,
    },
    {
      key: 'galleryReservedImages' as const,
      label: t('cacheCategoryGalleryReserved'),
      desc: t('cacheCategoryGalleryReservedDesc'),
      stat: cacheBreakdown
        ? `${cacheBreakdown.galleryReservedImages.blobCount} · ${formatBytesCompact(cacheBreakdown.galleryReservedImages.bytes)}`
        : emptyStatLabel,
    },
    {
      key: 'nativeAndLinux' as const,
      label: t('cacheCategoryNativeLinux'),
      desc: t('cacheCategoryNativeLinuxDesc'),
      stat: cacheBreakdown ? `${cacheBreakdown.nativeAndLinux.count} · ${formatBytesCompact(cacheBreakdown.nativeAndLinux.bytes)}` : emptyStatLabel,
    },
  ];

  const selectedCount = [
    cacheSelection.feedCache,
    cacheSelection.profileCache,
    cacheSelection.curationAndInbox,
    cacheSelection.tempServiceData,
    cacheSelection.pinnedPosts,
    cacheSelection.imageBlobs,
    cacheSelection.stockAndSw,
    cacheSelection.galleryReservedImages,
    cacheSelection.nativeAndLinux,
  ].filter(Boolean).length;

  const handleClearProfileOnly = async () => {
    if (isClearingCache) return;
    setIsClearingCache(true);
    try {
      const onlyProfile: CacheClearSelection = {
        feedCache: false,
        profileCache: true,
        curationAndInbox: false,
        tempServiceData: false,
        pinnedPosts: false,
        imageBlobs: false,
        stockAndSw: false,
        galleryReservedImages: false,
        alsoRemoveGalleryLinks: false,
        nativeAndLinux: false,
      };
      await handleClearCache(onlyProfile);
      await refreshCacheStats();
    } finally {
      setIsClearingCache(false);
    }
  };

  return (
    <div className="p-4 bg-[var(--bg-main)]/50 border border-[var(--border-color)] rounded-xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Database size={16} className="text-rose-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-[var(--text-main)] truncate">{t('clearAppCache')}</h3>
            <p className="text-[10px] text-[var(--text-muted)] leading-tight">{t('cacheProtectedNote')}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void refreshCacheStats()}
          disabled={isScanningCache}
          className="px-2.5 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] hover:border-cyan-500/40 text-[10px] font-semibold text-[var(--text-main)] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw size={12} className={isScanningCache ? 'animate-spin' : ''} />
          <span>{t('cacheScanBtn')}</span>
        </button>
      </div>

      {!cacheBreakdown && !isScanningCache && (
        <p className="text-[10px] text-[var(--text-muted)] px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)]/60 border border-[var(--border-color)]">
          {t('cacheNotScannedHint')}
        </p>
      )}

      <div className="divide-y divide-[var(--border-color)] border border-[var(--border-color)] rounded-lg bg-[var(--bg-card)] overflow-hidden">
        {categories.map((item) => {
          const checked = cacheSelection[item.key];
          return (
            <div key={item.key} className="px-3 py-2 flex flex-col gap-1.5">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div className="flex items-start gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={Boolean(checked)}
                    onChange={(e) => {
                      const nextChecked = e.target.checked;
                      setCacheSelection((prev) => ({
                        ...prev,
                        [item.key]: nextChecked,
                        alsoRemoveGalleryLinks:
                          item.key === 'galleryReservedImages' && !nextChecked
                            ? false
                            : prev.alsoRemoveGalleryLinks,
                      }));
                    }}
                    className="mt-0.5 accent-cyan-500 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[var(--text-main)] leading-snug flex items-center gap-1.5">
                      {item.key === 'galleryReservedImages' && <Shield size={11} className="text-emerald-400 shrink-0" />}
                      <span>{item.label}</span>
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)] leading-snug">{item.desc}</div>
                  </div>
                </div>
                <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0 pt-0.5">
                  {item.stat}
                </span>
              </label>

              {item.key === 'profileCache' && (
                <div className="pl-6 flex items-center justify-end">
                  <button
                    type="button"
                    disabled={isClearingCache}
                    onClick={() => void handleClearProfileOnly()}
                    className="px-2.5 py-1 rounded-md border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-45 text-rose-400 text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    {isClearingCache ? <RefreshCw size={10} className="animate-spin" /> : <Trash2 size={10} />}
                    <span>{t('cacheClearProfileBtn')}</span>
                  </button>
                </div>
              )}

              {item.key === 'galleryReservedImages' && cacheSelection.galleryReservedImages && (
                <label className="pl-6 flex items-center justify-between gap-2 cursor-pointer">
                  <div className="flex items-center gap-2 min-w-0">
                    <input
                      type="checkbox"
                      checked={Boolean(cacheSelection.alsoRemoveGalleryLinks)}
                      onChange={(e) =>
                        setCacheSelection((prev) => ({
                          ...prev,
                          alsoRemoveGalleryLinks: e.target.checked,
                        }))
                      }
                      className="accent-rose-500 shrink-0"
                    />
                    <span className="text-[10px] text-rose-400 leading-tight">{t('cacheAlsoRemoveGalleryLinks')}</span>
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap shrink-0">
                    {cacheBreakdown?.galleryReservedImages.uploadedLinksCount ?? 0}
                  </span>
                </label>
              )}
            </div>
          );
        })}
      </div>

      {cacheBreakdown && cacheBreakdown.nativeAndLinux.platform !== 'web' && (
        <div className="border border-[var(--border-color)] rounded-lg bg-[var(--bg-card)] px-3 py-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
              <FolderOpen size={12} />
              {t('linuxDirsDetectedLabel')}
            </span>
            {cacheBreakdown.nativeAndLinux.dirs.some((d) => !d.isProtectedInfo && d.cachePaths.length > 0) && (
              <button
                type="button"
                disabled={isClearingCache}
                onClick={async () => {
                  if (isClearingCache) return;
                  setIsClearingCache(true);
                  try {
                    const onlyNative: CacheClearSelection = {
                      feedCache: false,
                      profileCache: false,
                      curationAndInbox: false,
                      tempServiceData: false,
                      pinnedPosts: false,
                      imageBlobs: false,
                      stockAndSw: false,
                      galleryReservedImages: false,
                      alsoRemoveGalleryLinks: false,
                      nativeAndLinux: true,
                    };
                    const targets = cacheBreakdown.nativeAndLinux.dirs
                      .filter((d) => !d.isProtectedInfo)
                      .flatMap((d) => d.cachePaths);
                    await handleClearCache(onlyNative, targets);
                    await refreshCacheStats();
                  } finally {
                    setIsClearingCache(false);
                  }
                }}
                className="px-2 py-0.5 rounded border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-45 text-rose-400 text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
              >
                {isClearingCache && <RefreshCw size={10} className="animate-spin" />}
                <span>{t('linuxDirClearBtn')}</span>
              </button>
            )}
          </div>

          {cacheBreakdown.nativeAndLinux.dirs.length === 0 ? (
            <p className="text-[10px] text-[var(--text-muted)]">{t('linuxDirsNone')}</p>
          ) : (
            <div className="space-y-1 max-h-36 overflow-y-auto custom-scrollbar pr-1">
              {cacheBreakdown.nativeAndLinux.dirs.map((dir) => (
                <div key={dir.baseDir} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums">
                    <div className="flex items-center gap-1.5 min-w-0 text-[var(--text-main)]">
                      {dir.isProtectedInfo && <Shield size={10} className="text-emerald-400 shrink-0" />}
                      <span className="truncate" title={dir.baseDir}>
                        {dir.label}
                        {dir.isCurrentApp ? ` · ${t('linuxDirActiveTag')}` : ''}
                        {dir.isDuplicateOrOrphan ? ` · ${t('linuxDirOrphanTag')}` : ''}
                      </span>
                    </div>
                    <span className="text-[var(--text-muted)] whitespace-nowrap shrink-0">
                      {formatBytesCompact(dir.sizeBytes)}
                    </span>
                  </div>
                  {dir.cachePathSizes && dir.cachePathSizes.length > 0 && (
                    <div className="pl-3 space-y-0.5">
                      {dir.cachePathSizes.map((sub) => (
                        <div
                          key={sub.path}
                          className="flex items-center justify-between gap-2 text-[9px] font-mono text-[var(--text-muted)]"
                        >
                          <span className="truncate" title={sub.path}>
                            {sub.path}
                          </span>
                          <span className="whitespace-nowrap shrink-0">{formatBytesCompact(sub.sizeBytes)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-2 pt-0.5">
        <button
          type="button"
          disabled={isClearingCache || selectedCount === 0}
          onClick={async () => {
            if (isClearingCache) return;
            setIsClearingCache(true);
            try {
              await handleClearCache(cacheSelection);
              await refreshCacheStats();
            } finally {
              setIsClearingCache(false);
            }
          }}
          className="px-4 py-2 bg-rose-600/85 hover:bg-rose-500 disabled:opacity-45 text-white rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isClearingCache ? <RefreshCw size={13} className="animate-spin" /> : <Trash2 size={13} />}
          <span>{t('cacheClearSelectedBtn').replace('{count}', String(selectedCount))}</span>
        </button>
      </div>
    </div>
  );
};
