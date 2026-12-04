import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutGrid,
  List as ListIcon,
  ChevronDown,
  ChevronUp,
  Trash2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Rows,
  Columns,
  PanelLeft,
  PanelRight,
  Search,
  ArrowUpDown,
  Image as ImageIcon
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { ImageItem, AuthType } from '../../types';
import { AccountSelector } from '../common/AccountSelector';
import { type LocalImageSortOrder } from '../../hooks/useSteemGallery';
import { TextWrapIcon, ImageCaptionIcon } from './SidebarIcons';
import { type SidebarGalleryMode } from './SidebarGalleryTabsHeader';
import { useMediaPreferencesStore } from '../../store/mediaPreferencesStore';

interface SidebarGalleryControlsPanelProps {
  galleryMode: SidebarGalleryMode;
  isGallerySettingsCollapsed: boolean;
  setIsGallerySettingsCollapsed: (collapsed: boolean) => void;
  isUploading: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  imageInsertFormat: string;
  setImageInsertFormat: (format: any) => void;
  pexelsSettings: any;
  setPexelsSettings: React.Dispatch<React.SetStateAction<any>>;
  authType?: AuthType | 'VAULT';
  username: string;
  selectedVaultUser: string;
  imageUploadAccount: string;
  setImageUploadAccount: (acc: string) => void;
  keychainAccounts?: string[];
  vaultAccounts: string[];
  onSelectAccount?: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
  onAddKeychainAccount?: (user: string) => void;
  onOpenVaultManager?: () => void;
  setActiveModal: (modal: any) => void;
  pexelsResults: any[];
  setPexelsResults: React.Dispatch<React.SetStateAction<any[]>>;
  notify: (msg: string, type?: any) => void;
  performanceMode: boolean;
  setPerformanceMode?: (val: boolean) => void;
  isTrafficOptimized: boolean;
  setIsTrafficOptimized: (val: boolean) => void;
  isExifEnabled: boolean;
  setIsExifEnabled: (enabled: boolean) => void;
  isTextWrapEnabled: boolean;
  setIsTextWrapEnabled: (enabled: boolean) => void;
  gridWithCaptions: boolean;
  setGridWithCaptions: (captions: boolean) => void;
  singleCaptionAlign: 'left' | 'center' | 'right';
  setSingleCaptionAlign: (align: 'left' | 'center' | 'right') => void;
  insertGrid: () => void;
  images: ImageItem[];
  selectedCachedUrls?: Set<string>;
  gridLayout: 'col' | 'col-table' | 'row' | 'grid-2' | 'col-img-text' | 'col-text-img';
  setGridLayout: React.Dispatch<React.SetStateAction<'col' | 'col-table' | 'row' | 'grid-2' | 'col-img-text' | 'col-text-img'>>;
  gallerySearch: string;
  setGallerySearch: (query: string) => void;
  handleExternalSearch: (query: string, page?: number) => void;
  isSearchingPexels: boolean;
  localSort: LocalImageSortOrder;
  setLocalSort?: (sort: LocalImageSortOrder) => void;
  t: (key: any) => string;
}

export const SidebarGalleryControlsPanel: React.FC<SidebarGalleryControlsPanelProps> = ({
  galleryMode,
  isGallerySettingsCollapsed,
  setIsGallerySettingsCollapsed,
  isUploading,
  fileInputRef,
  imageInsertFormat,
  setImageInsertFormat,
  pexelsSettings,
  setPexelsSettings,
  authType,
  username,
  selectedVaultUser,
  imageUploadAccount,
  setImageUploadAccount,
  keychainAccounts,
  vaultAccounts,
  onSelectAccount,
  onAddKeychainAccount,
  onOpenVaultManager,
  setActiveModal,
  pexelsResults,
  setPexelsResults,
  notify,
  performanceMode,
  setPerformanceMode,
  isTrafficOptimized,
  setIsTrafficOptimized,
  isExifEnabled,
  setIsExifEnabled,
  isTextWrapEnabled,
  setIsTextWrapEnabled,
  gridWithCaptions,
  setGridWithCaptions,
  singleCaptionAlign,
  setSingleCaptionAlign,
  insertGrid,
  images,
  selectedCachedUrls,
  gridLayout,
  setGridLayout,
  gallerySearch,
  setGallerySearch,
  handleExternalSearch,
  isSearchingPexels,
  localSort,
  setLocalSort,
  t
}) => {
  const isCompressionEnabled = useMediaPreferencesStore((s) => s.isCompressionEnabled);
  const toggleCompressionEnabled = useMediaPreferencesStore((s) => s.toggleCompressionEnabled);
  const isWatermarkEnabled = useMediaPreferencesStore((s) => s.watermark.enabled);
  const toggleWatermarkEnabled = useMediaPreferencesStore((s) => s.toggleWatermarkEnabled);

  const selectedCount =
    galleryMode === 'local'
      ? images.filter(i => i.selected).length
      : galleryMode === 'cached'
        ? (selectedCachedUrls?.size || 0)
        : pexelsResults.filter(p => p.selected).length;

  return (
    <>
      <div className="flex flex-col gap-2 mb-2 shrink-0">
        {isGallerySettingsCollapsed && (
          <div
            onClick={() => setIsGallerySettingsCollapsed(false)}
            className="flex items-center justify-between mb-0.5 cursor-pointer group"
          >
            <span className="text-[9px] font-bold text-muted-token uppercase tracking-widest leading-none group-hover:text-cyan-400 transition-colors">{t('editorTools')}</span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsGallerySettingsCollapsed(false);
              }}
              className="p-1 rounded bg-[var(--bg-card)]/50 hover:surface-card text-muted-token transition-all"
              title={t('settings')}
            >
              <ChevronDown className="shrink-0" style={{ width: 'var(--gallery-icon-size, 16px)', height: 'var(--gallery-icon-size, 16px)' }} />
            </button>
          </div>
        )}

        <AnimatePresence>
          {!isGallerySettingsCollapsed && (
            <motion.div
              key="sidebar-gallery-settings-panel"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="md:max-h-none overflow-y-auto custom-scrollbar pr-1 pb-1">
                {galleryMode === 'local' || galleryMode === 'cached' ? (
                  <div className="flex flex-col gap-1.5 shrink-0">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <button
                        onClick={() => {
                          fileInputRef.current?.click();
                        }}
                        disabled={isUploading}
                        className="px-3 py-1.5 flex-1 bg-cyan-600 hover:bg-cyan-500 text-on-accent disabled:opacity-50 border border-cyan-500/30 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1.5 min-w-0"
                        title={t('insert')}
                      >
                        {isUploading ? (
                          <div className="w-4 h-4 border-2 border-[var(--text-on-accent)]/30 border-t-[var(--text-on-accent)] rounded-full animate-spin" />
                        ) : <ImageIcon className="shrink-0" style={{ width: 'var(--gallery-icon-size, 16px)', height: 'var(--gallery-icon-size, 16px)' }} />}
                        <span className="truncate">{t('insert')}</span>
                      </button>

                      <div className="flex items-center gap-1.5 ml-auto shrink-0">
                        <div className="flex bg-[var(--bg-card)]/50 p-0.5 rounded border border-subtle-token">
                          <button onClick={() => setImageInsertFormat('html')} className={cn("px-2 py-0.5 text-[9px] font-black rounded transition-all", imageInsertFormat === 'html' ? "bg-cyan-600 text-on-accent" : "text-muted-token hover:text-primary")}>HTML</button>
                          <button onClick={() => setImageInsertFormat('markdown')} className={cn("px-2 py-0.5 text-[9px] font-black rounded transition-all", imageInsertFormat === 'markdown' ? "bg-cyan-600 text-on-accent" : "text-muted-token hover:text-primary")}>MD</button>
                        </div>
                        <div className="flex bg-[var(--bg-card)]/50 p-0.5 rounded border border-subtle-token">
                          <button onClick={() => setPexelsSettings((prev: any) => ({ ...prev, linkEmbedded: !prev.linkEmbedded }))} className={cn("px-2 py-0.5 text-[8px] font-bold rounded uppercase transition-all", pexelsSettings.linkEmbedded ? "surface-card-hover text-blue-400" : "text-muted-token hover:text-secondary")} title={t('linkInImg')}>LINK</button>
                        </div>
                        <button
                          onClick={() => setIsGallerySettingsCollapsed(true)}
                          className="p-1 rounded bg-[var(--bg-card)]/50 hover:surface-card text-cyan-400 transition-all ml-1 shrink-0"
                          title={t('settings')}
                        >
                          <ChevronUp className="shrink-0" style={{ width: 'var(--gallery-icon-size, 16px)', height: 'var(--gallery-icon-size, 16px)' }} />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      <div className="col-span-2 sm:col-span-3 flex items-center justify-between gap-2 p-1 bg-[var(--bg-card)]/80 rounded-xl border border-token shadow-sm overflow-hidden">
                        <AccountSelector
                          authType={authType || (imageUploadAccount ? 'VAULT' : 'KEYCHAIN')}
                          currentUsername={username}
                          selectedVaultUser={selectedVaultUser || imageUploadAccount}
                          keychainAccounts={keychainAccounts || []}
                          vaultAccounts={vaultAccounts || []}
                          onSelectAccount={(user, type) => {
                            if (onSelectAccount) {
                              onSelectAccount(user, type);
                            }
                            if (type === 'VAULT') {
                              setImageUploadAccount(user);
                            } else {
                              setImageUploadAccount('');
                            }
                          }}
                          onAddKeychainAccount={onAddKeychainAccount}
                          onOpenVaultManager={onOpenVaultManager || (() => setActiveModal('keys'))}
                          t={t}
                          compact
                          className="w-full justify-between bg-transparent border-none p-0.5 shadow-none"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 shrink-0">
                    <div className="flex-1 flex flex-col justify-center min-w-0">
                      <p className="text-[8px] text-muted-token truncate">
                        {galleryMode === 'pexels' ? t('pexelsSearch') :
                          `Search ${galleryMode === 'unsplash' ? 'Unsplash' : 'Pixabay'}`}
                      </p>
                    </div>
                    {pexelsResults.length > 0 && (
                      <button
                        onClick={() => {
                          setPexelsResults([]);
                          notify(t('cacheCleared'));
                        }}
                        className="px-2 py-1.5 bg-[var(--bg-card)]/50 hover:bg-red-900/30 text-red-400 border border-red-900/20 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center shrink-0"
                        title={t('clearCache')}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                    <div className="flex items-center gap-1.5 shrink-0 ml-auto mr-0.5">
                      <div className="flex bg-[var(--bg-card)]/50 p-0.5 rounded border border-subtle-token">
                        <button onClick={() => setImageInsertFormat('html')} className={cn("px-2 py-0.5 text-[9px] font-black rounded transition-all", imageInsertFormat === 'html' ? "bg-cyan-600 text-on-accent" : "text-muted-token hover:text-primary")}>HTML</button>
                        <button onClick={() => setImageInsertFormat('markdown')} className={cn("px-2 py-0.5 text-[9px] font-black rounded transition-all", imageInsertFormat === 'markdown' ? "bg-cyan-600 text-on-accent" : "text-muted-token hover:text-primary")}>MD</button>
                      </div>
                      <div className="flex bg-[var(--bg-card)]/50 p-0.5 rounded border border-subtle-token">
                        <button onClick={() => setPexelsSettings((prev: any) => ({ ...prev, withAttribution: !prev.withAttribution }))} className={cn("px-1.5 py-0.5 text-[8px] font-bold rounded uppercase transition-all", pexelsSettings.withAttribution ? "surface-card-hover text-green-400" : "text-muted-token hover:text-secondary")} title={t('attribution')}>ATTR</button>
                        <button onClick={() => setPexelsSettings((prev: any) => ({ ...prev, linkEmbedded: !prev.linkEmbedded }))} className={cn("px-1.5 py-0.5 text-[8px] font-bold rounded uppercase transition-all", pexelsSettings.linkEmbedded ? "surface-card-hover text-blue-400" : "text-muted-token hover:text-secondary")} title={t('linkInImg')}>LINK</button>
                      </div>
                      <button
                        onClick={() => setIsGallerySettingsCollapsed(true)}
                        className="p-1 rounded bg-[var(--bg-card)]/50 hover:surface-card text-cyan-400 transition-all ml-1 shrink-0"
                        title={t('settings')}
                      >
                        <ChevronUp size={16} />
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5 mt-1.5 shrink-0">
                  <button
                    title={t('performanceDesc')}
                    onClick={() => {
                      setPerformanceMode?.(!performanceMode);
                    }}
                    className={cn("flex justify-between items-center px-1.5 py-1 rounded border", performanceMode ? "bg-[rgb(var(--accent-color)/0.14)] border-[rgb(var(--accent-color)/0.45)] text-cyan-400" : "bg-[var(--bg-card)]/30 border-subtle-token text-muted-token")}
                  >
                    <span className="text-[9px] font-bold uppercase truncate">{t('performanceMode')}</span>
                    <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", performanceMode ? "bg-[rgb(var(--accent-color))]" : "bg-[var(--border-color)]")} />
                  </button>

                  <button
                    onClick={() => {
                      const newState = !isTrafficOptimized;
                      setIsTrafficOptimized(newState);
                      localStorage.setItem('steem_traffic_optimized', newState.toString());
                    }}
                    className={cn("flex justify-between items-center px-1.5 py-1 rounded border", isTrafficOptimized ? "bg-[rgb(var(--accent-color)/0.14)] border-[rgb(var(--accent-color)/0.45)] text-cyan-400" : "bg-[var(--bg-card)]/30 border-subtle-token text-muted-token")}
                  >
                    <span className="text-[9px] font-bold uppercase truncate">{t('trafficOptimization')?.substring(0, 6)}</span>
                    <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", isTrafficOptimized ? "bg-[rgb(var(--accent-color))]" : "bg-[var(--border-color)]")} />
                  </button>

                  <button
                    onClick={() => {
                      const newState = !isExifEnabled;
                      setIsExifEnabled(newState);
                      localStorage.setItem('steem_exif_enabled', newState.toString());
                    }}
                    className={cn("flex justify-between items-center px-1.5 py-1 rounded border", isExifEnabled ? "bg-[rgb(var(--accent-color)/0.14)] border-[rgb(var(--accent-color)/0.45)] text-cyan-400" : "bg-[var(--bg-card)]/30 border-subtle-token text-muted-token")}
                  >
                    <span className="text-[9px] font-bold uppercase truncate">{t('exifEnabled')}</span>
                    <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", isExifEnabled ? "bg-[rgb(var(--accent-color))]" : "bg-[var(--border-color)]")} />
                  </button>

                  <button
                    type="button"
                    title={t('imgOptToggleHint')}
                    onClick={toggleCompressionEnabled}
                    className={cn("flex justify-between items-center px-1.5 py-1 rounded border cursor-pointer", isCompressionEnabled ? "bg-[rgb(var(--accent-color)/0.14)] border-[rgb(var(--accent-color)/0.45)] text-cyan-400" : "bg-[var(--bg-card)]/30 border-subtle-token text-muted-token")}
                  >
                    <span className="text-[9px] font-bold uppercase truncate">{t('imgOptSidebarShortBtn')}</span>
                    <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", isCompressionEnabled ? "bg-[rgb(var(--accent-color))]" : "bg-[var(--border-color)]")} />
                  </button>

                  <button
                    type="button"
                    title={t('imgWmEnableHint')}
                    onClick={toggleWatermarkEnabled}
                    className={cn("col-span-2 flex justify-between items-center px-1.5 py-1 rounded border cursor-pointer", isWatermarkEnabled ? "bg-[rgb(var(--accent-color)/0.14)] border-[rgb(var(--accent-color)/0.45)] text-cyan-400" : "bg-[var(--bg-card)]/30 border-subtle-token text-muted-token")}
                  >
                    <span className="text-[9px] font-bold uppercase truncate">{t('imgWmSidebarShortBtn')}</span>
                    <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", isWatermarkEnabled ? "bg-[rgb(var(--accent-color))]" : "bg-[var(--border-color)]")} />
                  </button>
                </div>

                <div className="flex flex-col gap-1.5 mt-1.5 mb-1 p-1 bg-[var(--bg-sidebar)]/60 rounded-xl border border-subtle-token shrink-0 select-none">
                  <div className="flex items-center gap-1.5 w-full">
                    <button
                      onClick={() => setIsTextWrapEnabled(!isTextWrapEnabled)}
                      className={cn("flex items-center justify-center px-2 py-1.5 rounded-lg border transition-colors flex-1 min-w-0", isTextWrapEnabled ? "bg-[rgb(var(--accent-color)/0.14)] border-[rgb(var(--accent-color)/0.45)] text-cyan-400" : "bg-[var(--bg-card)]/30 border-subtle-token text-muted-token hover:bg-[var(--bg-card)]/50 hover:text-primary")}
                      title={t('textWrap')}
                    >
                      <TextWrapIcon className="shrink-0" style={{ width: 'var(--gallery-icon-size, 15px)', height: 'var(--gallery-icon-size, 15px)' }} />
                    </button>

                    <button
                      onClick={() => setGridWithCaptions(!gridWithCaptions)}
                      className={cn("flex items-center justify-center px-2 py-1.5 rounded-lg border transition-colors flex-1 min-w-0", gridWithCaptions ? "bg-[rgb(var(--accent-color)/0.14)] border-[rgb(var(--accent-color)/0.45)] text-cyan-400" : "bg-[var(--bg-card)]/30 border-subtle-token text-muted-token hover:bg-[var(--bg-card)]/50 hover:text-primary")}
                      title={t('addCaption')}
                    >
                      <ImageCaptionIcon className="shrink-0" style={{ width: 'var(--gallery-icon-size, 15px)', height: 'var(--gallery-icon-size, 15px)' }} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 w-full">
                    <div className="flex bg-[var(--bg-main)]/50 rounded-lg p-0.5 border border-subtle-token hover:border-token transition-colors shrink-0">
                      {(['left', 'center', 'right'] as const).map(p => (
                        <button
                          key={p}
                          onClick={() => setSingleCaptionAlign(p)}
                          className={cn(
                            "p-1.5 rounded transition-all flex items-center justify-center",
                            singleCaptionAlign === p ? "bg-cyan-600 text-on-accent shadow-sm" : "text-muted-token hover:text-primary active:scale-95"
                          )}
                        >
                          {p === 'left' ? (
                            <AlignLeft className="shrink-0" style={{ width: 'var(--gallery-icon-size, 15px)', height: 'var(--gallery-icon-size, 15px)' }} />
                          ) : p === 'center' ? (
                            <AlignCenter className="shrink-0" style={{ width: 'var(--gallery-icon-size, 15px)', height: 'var(--gallery-icon-size, 15px)' }} />
                          ) : (
                            <AlignRight className="shrink-0" style={{ width: 'var(--gallery-icon-size, 15px)', height: 'var(--gallery-icon-size, 15px)' }} />
                          )}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => insertGrid()}
                      disabled={selectedCount === 0}
                      className="flex-1 px-3 py-1.5 surface-card hover:bg-[rgb(var(--accent-color)/0.15)] disabled:opacity-50 border border-token hover:border-focus-token text-cyan-400 rounded-lg text-[10px] font-bold transition-colors flex items-center justify-center gap-1.5 min-w-0"
                      title={t('createGrid')}
                    >
                      <LayoutGrid className="shrink-0" style={{ width: 'var(--gallery-icon-size, 12px)', height: 'var(--gallery-icon-size, 12px)' }} /> ({selectedCount})
                    </button>
                  </div>

                  <div className="flex justify-between sm:justify-center bg-[var(--bg-main)]/50 rounded-lg p-0.5 border border-subtle-token hover:border-token transition-colors w-full overflow-x-auto no-scrollbar gap-0.5">
                    {(['col', 'col-table', 'grid-2', 'row', 'col-img-text', 'col-text-img'] as const).map(l => (
                      <button
                        key={l}
                        onClick={() => setGridLayout(l)}
                        className={cn(
                          "p-1.5 shrink-0 rounded transition-all flex-1 sm:flex-none flex justify-center items-center",
                          gridLayout === l ? "bg-cyan-600 text-on-accent shadow-sm" : "text-muted-token hover:text-primary active:scale-95"
                        )}
                        title={l === 'col' ? t('layoutCol') : l === 'col-table' ? t('layoutColTable') : l === 'grid-2' ? t('layoutGrid2') : l === 'row' ? t('layoutRow') : l === 'col-img-text' ? t('layoutColImgText') : t('layoutColTextImg')}
                      >
                        {l === 'col' ? (
                          <ListIcon className="shrink-0" style={{ width: 'var(--gallery-icon-size, 15px)', height: 'var(--gallery-icon-size, 15px)' }} />
                        ) : l === 'col-table' ? (
                          <Rows className="shrink-0" style={{ width: 'var(--gallery-icon-size, 15px)', height: 'var(--gallery-icon-size, 15px)' }} />
                        ) : l === 'grid-2' ? (
                          <LayoutGrid className="shrink-0" style={{ width: 'var(--gallery-icon-size, 15px)', height: 'var(--gallery-icon-size, 15px)' }} />
                        ) : l === 'row' ? (
                          <Columns className="shrink-0" style={{ width: 'var(--gallery-icon-size, 15px)', height: 'var(--gallery-icon-size, 15px)' }} />
                        ) : l === 'col-img-text' ? (
                          <PanelLeft className="shrink-0" style={{ width: 'var(--gallery-icon-size, 15px)', height: 'var(--gallery-icon-size, 15px)' }} />
                        ) : (
                          <PanelRight className="shrink-0" style={{ width: 'var(--gallery-icon-size, 15px)', height: 'var(--gallery-icon-size, 15px)' }} />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex items-center gap-1.5 mb-2 shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] shrink-0" style={{ width: 'var(--gallery-icon-size, 16px)', height: 'var(--gallery-icon-size, 16px)' }} />
          <input
            type="text"
            placeholder={
              galleryMode === 'local' ? t('gallery') + "..." :
                galleryMode === 'cached' ? t('cachedImagesSearchPlaceholder') :
                  galleryMode === 'pexels' ? t('pexelsSearch') + " (Enter)..." :
                    `Search ${galleryMode === 'unsplash' ? 'Unsplash' : 'Pixabay'} (Enter)...`
            }
            className="w-full bg-[var(--bg-card)] border border-[var(--border-color)] rounded-lg py-1 pl-7 pr-2 text-[10px] text-[var(--text-main)] outline-none focus:ring-1 focus:ring-cyan-500"
            value={gallerySearch ?? ''}
            onChange={e => setGallerySearch(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && galleryMode !== 'local' && galleryMode !== 'cached') {
                handleExternalSearch(gallerySearch);
              }
            }}
          />
          {galleryMode !== 'local' && galleryMode !== 'cached' && isSearchingPexels && (
            <div className="absolute right-2 top-1/2 -translate-y-1/2">
              <div className="w-2.5 h-2.5 border-2 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
            </div>
          )}
        </div>
        {galleryMode === 'local' && setLocalSort && (
          <label className="flex items-center gap-1 px-1.5 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] text-[10px] text-[var(--text-main)] shrink-0" title={t('gallerySortAria')}>
            <ArrowUpDown size={12} className="text-[var(--text-muted)] shrink-0" />
            <select
              aria-label={t('gallerySortAria')}
              value={localSort ?? 'manual'}
              onChange={(e) => setLocalSort(e.target.value as LocalImageSortOrder)}
              className="bg-transparent text-[10px] text-[var(--text-main)] outline-none cursor-pointer max-w-[105px]"
            >
              <option value="manual" className="bg-[var(--bg-sidebar)] text-[var(--text-main)]">{t('gallerySortManual')}</option>
              <option value="newest" className="bg-[var(--bg-sidebar)] text-[var(--text-main)]">{t('gallerySortNewest')}</option>
              <option value="oldest" className="bg-[var(--bg-sidebar)] text-[var(--text-main)]">{t('gallerySortOldest')}</option>
            </select>
          </label>
        )}
      </div>
    </>
  );
};
