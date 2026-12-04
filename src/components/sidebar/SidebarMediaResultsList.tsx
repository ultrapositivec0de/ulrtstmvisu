import React from 'react';
import { Trash2, Search } from 'lucide-react';
import { cn } from '../../lib/utils';
import { ImageItem } from '../../types';
import ImageItemComp from '../ImageItem';
import ExternalImageItem from '../ExternalImageItem';
import { CachedImagesPanel, type CachedImageFilter, type CachedImageSortOrder } from '../gallery/CachedImagesPanel';
import { type CachedImageRecord } from '../../services/imageCacheDb';
import { type LocalImageSortOrder } from '../../hooks/useSteemGallery';
import { type SidebarGalleryMode } from './SidebarGalleryTabsHeader';

interface SidebarMediaResultsListProps {
  isGalleryCollapsed: boolean;
  galleryMode: SidebarGalleryMode;
  galleryView: 'grid' | 'list';
  isTrafficOptimized: boolean;
  filteredLocalImages: ImageItem[];
  localSort: LocalImageSortOrder;
  images: ImageItem[];
  setImages: React.Dispatch<React.SetStateAction<ImageItem[]>>;
  toggleImageSelection: (index: number) => void;
  moveImageLocal: (filteredIdx: number, direction: -1 | 1) => void;
  deleteLocalImage?: (url: string) => void | Promise<void>;
  insertImage: (url: string, name: string, position: 'left' | 'right' | 'center' | 'plain') => void;
  uploadExternalImage: (url: string, fileName?: string) => Promise<void>;
  filteredCachedImages: CachedImageRecord[];
  cachedFilter: CachedImageFilter;
  setCachedFilter?: (filter: CachedImageFilter) => void;
  cachedSort: CachedImageSortOrder;
  setCachedSort?: (sort: CachedImageSortOrder) => void;
  selectedCachedUrls?: Set<string>;
  toggleCachedSelection?: (url: string) => void;
  selectAllCached?: () => void;
  clearCachedSelection?: () => void;
  deleteSingleCachedImage?: (url: string, mode: 'blob_only' | 'full') => void;
  deleteSelectedCachedImages?: (mode: 'blob_only' | 'full') => void;
  insertGrid: () => void;
  pexelsResults: any[];
  setPexelsResults: React.Dispatch<React.SetStateAction<any[]>>;
  insertExternalImage: (photo: any, position: 'left' | 'right' | 'center' | 'plain') => void;
  isSearchingPexels: boolean;
  gallerySearch: string;
  pexelsPage: number;
  handleExternalSearch: (query: string, page?: number) => void;
  sourceInput: string;
  setSourceInput: React.Dispatch<React.SetStateAction<string>>;
  parseImages: (input: string) => void;
  t: (key: any) => string;
}

export const SidebarMediaResultsList: React.FC<SidebarMediaResultsListProps> = ({
  isGalleryCollapsed,
  galleryMode,
  galleryView,
  isTrafficOptimized,
  filteredLocalImages,
  localSort,
  images,
  setImages,
  toggleImageSelection,
  moveImageLocal,
  deleteLocalImage,
  insertImage,
  uploadExternalImage,
  filteredCachedImages,
  cachedFilter,
  setCachedFilter,
  cachedSort,
  setCachedSort,
  selectedCachedUrls,
  toggleCachedSelection,
  selectAllCached,
  clearCachedSelection,
  deleteSingleCachedImage,
  deleteSelectedCachedImages,
  insertGrid,
  pexelsResults,
  setPexelsResults,
  insertExternalImage,
  isSearchingPexels,
  gallerySearch,
  pexelsPage,
  handleExternalSearch,
  sourceInput,
  setSourceInput,
  parseImages,
  t
}) => {
  return (
    <>
      {galleryMode === 'cached' ? (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden px-1 mt-1">
          <CachedImagesPanel
            records={filteredCachedImages}
            galleryView={galleryView}
            filter={cachedFilter}
            setFilter={setCachedFilter || (() => {})}
            sortOrder={cachedSort}
            onSortChange={setCachedSort}
            selectedUrls={selectedCachedUrls || new Set()}
            onToggleSelect={toggleCachedSelection || (() => {})}
            onSelectAll={selectAllCached || (() => {})}
            onClearSelection={clearCachedSelection || (() => {})}
            onInsert={(url, name, pos) => insertImage(url, name, pos)}
            onInsertGrid={insertGrid}
            onDeleteSingle={deleteSingleCachedImage || (() => {})}
            onDeleteSelected={deleteSelectedCachedImages || (() => {})}
            isCollapsed={isGalleryCollapsed}
            t={t}
          />
        </div>
      ) : (
        <div className={cn(
          "overflow-y-auto custom-scrollbar flex-1 min-h-0 px-1 mt-1",
          !isGalleryCollapsed && galleryView === 'grid' ? "grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] auto-rows-min gap-3 content-start" : "flex flex-col gap-2"
        )}>
          {galleryMode === 'local' ? (
            filteredLocalImages.map((img: ImageItem, idx: number) => (
              <ImageItemComp
                key={img.url + idx}
                img={img}
                idx={idx}
                galleryView={galleryView}
                isTrafficOptimized={isTrafficOptimized}
                onToggle={toggleImageSelection}
                onInsert={(url: any, name: any, pos?: any) => {
                  insertImage(url, name, pos);
                }}
                onHost={uploadExternalImage}
                deleteTitle={t('removeFromSessionGallery')}
                onDelete={(i: any) => {
                  const url = filteredLocalImages[i]?.url;
                  if (!url) return;
                  if (deleteLocalImage) {
                    void deleteLocalImage(url);
                  } else {
                    setImages(prev => prev.filter(x => x.url !== url));
                  }
                }}
                onMoveLeft={localSort === 'manual' && idx > 0 ? (i: any) => moveImageLocal(i, -1) : undefined}
                onMoveRight={localSort === 'manual' && idx < filteredLocalImages.length - 1 ? (i: any) => moveImageLocal(i, 1) : undefined}
                t={t}
                isCollapsed={isGalleryCollapsed}
              />
            ))
          ) : (
            pexelsResults.length > 0 ? (
              pexelsResults.map((photo: any, idx: number) => (
                <ExternalImageItem
                  key={photo.id + '-' + (photo.source || 'ext') + '-' + idx}
                  photo={photo}
                  idx={idx}
                  galleryView={galleryView}
                  onToggle={(i: any) => setPexelsResults(prev => prev.map((p, j) => i === j ? { ...p, selected: !p.selected } : p))}
                  onInsert={(photo: any, pos?: any) => {
                    insertExternalImage(photo, pos);
                  }}
                  t={t}
                  isCollapsed={isGalleryCollapsed}
                />
              ))
            ) : (
              <div className={cn("flex flex-col items-center justify-center h-40 text-muted-token opacity-70 gap-2", isGalleryCollapsed && "hidden")}>
                <Search size={24} />
                <p className="text-[10px] text-center">
                  {t('pexelsSearch')}
                </p>
              </div>
            )
          )}
        </div>
      )}

      {galleryMode !== 'local' && galleryMode !== 'cached' && pexelsResults.length > 0 && !isSearchingPexels && !isGalleryCollapsed && (
        <div className="mt-2 flex justify-center">
          <button
            onClick={() => handleExternalSearch(gallerySearch, pexelsPage + 1)}
            className="px-4 py-1.5 surface-card hover:surface-card-hover text-secondary text-[10px] font-medium rounded-full transition-colors"
          >
            {t('loadMore')}
          </button>
        </div>
      )}

      {!isGalleryCollapsed && galleryMode === 'local' && (
        <div className="mt-2 shrink-0 border-t border-token pt-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9px] font-bold text-muted-token uppercase tracking-widest">{t('links')}</span>
            {(sourceInput || images.length > 0) && (
              <button
                onClick={() => { setSourceInput(''); setImages([]); }}
                className="text-[9px] text-red-400 hover:text-red-300 transition-colors flex items-center gap-1"
              >
                <Trash2 size={8} /> {t('clear')}
              </button>
            )}
          </div>
          <textarea
            className="w-full h-16 surface-input border rounded-lg p-1.5 text-[9px] focus:ring-1 focus:ring-cyan-500 outline-none resize-none custom-scrollbar"
            placeholder={t('pasteUrl')}
            value={sourceInput ?? ''}
            onChange={e => parseImages(e.target.value)}
          />
        </div>
      )}
    </>
  );
};
