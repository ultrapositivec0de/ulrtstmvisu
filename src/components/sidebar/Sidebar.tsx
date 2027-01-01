import React from 'react';
import { m, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { ImageItem } from '../../types';
import { useDeviceStore } from '../../store/deviceStore';
import { useAppUIStore } from '../../store/appUIStore';
import { useAuthSessionStore } from '../../store/authSessionStore';
import { useModalStore } from '../../store/modalStore';
import { useFeedbackStore } from '../../store/feedbackStore';
import { useTranslation } from '../../hooks/useTranslation';
import { type CachedImageFilter, type CachedImageSortOrder } from '../gallery/CachedImagesPanel';
import { type CachedImageRecord } from '../../services/imageCacheDb';
import { type LocalImageSortOrder } from '../../hooks/useSteemGallery';
import { TextWrapIcon, ImageCaptionIcon } from './SidebarIcons';
import { SidebarGalleryTabsHeader, type SidebarGalleryMode } from './SidebarGalleryTabsHeader';
import { SidebarGalleryControlsPanel } from './SidebarGalleryControlsPanel';
import { SidebarMediaResultsList } from './SidebarMediaResultsList';

export { TextWrapIcon, ImageCaptionIcon };

export interface SidebarProps {
  isGalleryCollapsed: boolean;
  setIsGalleryCollapsed: (collapsed: boolean) => void;
  getSidebarMotionConfig: () => any;
  // Upload account / identity selection callbacks
  imageUploadAccount: string;
  setImageUploadAccount: (acc: string) => void;
  onSelectAccount?: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
  // Gallery state
  galleryMode: SidebarGalleryMode;
  toggleGalleryMode: (mode: SidebarGalleryMode) => void;
  galleryView: 'grid' | 'list';
  setGalleryView: (view: 'grid' | 'list') => void;
  gallerySearch: string;
  setGallerySearch: (query: string) => void;
  filteredLocalImages: ImageItem[];
  localSort?: LocalImageSortOrder;
  setLocalSort?: (sort: LocalImageSortOrder) => void;
  images: ImageItem[];
  setImages: React.Dispatch<React.SetStateAction<ImageItem[]>>;
  toggleImageSelection: (index: number) => void;
  moveImageLocal: (filteredIdx: number, direction: -1 | 1) => void;
  deleteLocalImage?: (url: string) => void | Promise<void>;
  filteredCachedImages?: CachedImageRecord[];
  cachedFilter?: CachedImageFilter;
  setCachedFilter?: (filter: CachedImageFilter) => void;
  cachedSort?: CachedImageSortOrder;
  setCachedSort?: (sort: CachedImageSortOrder) => void;
  selectedCachedUrls?: Set<string>;
  toggleCachedSelection?: (url: string) => void;
  selectAllCached?: () => void;
  clearCachedSelection?: () => void;
  deleteSingleCachedImage?: (url: string, mode: 'blob_only' | 'full') => void;
  deleteSelectedCachedImages?: (mode: 'blob_only' | 'full') => void;
  insertImage: (url: string, name: string, position: 'left' | 'right' | 'center' | 'plain') => void;
  insertExternalImage: (photo: any, position: 'left' | 'right' | 'center' | 'plain') => void;
  uploadExternalImage: (url: string, fileName?: string) => Promise<void>;
  insertGrid: () => void;
  // External Search
  isSearchingPexels: boolean;
  pexelsResults: any[];
  setPexelsResults: React.Dispatch<React.SetStateAction<any[]>>;
  pexelsPage: number;
  handleExternalSearch: (query: string, page?: number) => void;
  pexelsApiKey: string | null;
  pixabayApiKey: string | null;
  unsplashAccessKey: string | null;
  isTrafficOptimized: boolean;
  setIsTrafficOptimized: (val: boolean) => void;
  performanceMode: boolean;
  setPerformanceMode?: (val: boolean) => void;
  pexelsSettings: any;
  setPexelsSettings: React.Dispatch<React.SetStateAction<any>>;
  // Layout & Formatting Options
  isGallerySettingsCollapsed: boolean;
  setIsGallerySettingsCollapsed: (collapsed: boolean) => void;
  gridLayout: 'col' | 'col-table' | 'row' | 'grid-2' | 'col-img-text' | 'col-text-img';
  setGridLayout: React.Dispatch<React.SetStateAction<'col' | 'col-table' | 'row' | 'grid-2' | 'col-img-text' | 'col-text-img'>>;
  gridWithCaptions: boolean;
  setGridWithCaptions: (captions: boolean) => void;
  singleCaptionAlign: 'left' | 'center' | 'right';
  setSingleCaptionAlign: (align: 'left' | 'center' | 'right') => void;
  isTextWrapEnabled: boolean;
  setIsTextWrapEnabled: (enabled: boolean) => void;
  isExifEnabled: boolean;
  setIsExifEnabled: (enabled: boolean) => void;
  imageInsertFormat: string;
  setImageInsertFormat: (format: any) => void;
  // Upload and parsing
  isUploading: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  prepareGalleryUpload?: () => void;
  sourceInput: string;
  setSourceInput: React.Dispatch<React.SetStateAction<string>>;
  parseImages: (input: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = (props) => {
  const { t } = useTranslation();
  const isMobileLayout = useDeviceStore((s) => s.isMobileLayout);
  const isSidebarOpen = useAppUIStore((s) => s.isSidebarOpen);
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const notify = useFeedbackStore((s) => s.notify);

  const username = useAuthSessionStore((s) => s.username);
  const vaultAccounts = useAuthSessionStore((s) => s.vaultAccounts);
  const selectedVaultUser = useAuthSessionStore((s) => s.selectedVaultUser);
  const authType = useAuthSessionStore((s) => s.authType);
  const keychainAccounts = useAuthSessionStore((s) => s.keychainAccounts);
  const addKeychainAccount = useAuthSessionStore((s) => s.addKeychainAccount);

  const {
    isGalleryCollapsed,
    setIsGalleryCollapsed,
    getSidebarMotionConfig,
    imageUploadAccount,
    setImageUploadAccount,
    onSelectAccount,
    galleryMode,
    toggleGalleryMode,
    galleryView,
    setGalleryView,
    gallerySearch,
    setGallerySearch,
    filteredLocalImages,
    localSort = 'manual',
    setLocalSort,
    images,
    setImages,
    toggleImageSelection,
    moveImageLocal,
    deleteLocalImage,
    filteredCachedImages = [],
    cachedFilter = 'all',
    setCachedFilter,
    cachedSort = 'newest',
    setCachedSort,
    selectedCachedUrls,
    toggleCachedSelection,
    selectAllCached,
    clearCachedSelection,
    deleteSingleCachedImage,
    deleteSelectedCachedImages,
    insertImage,
    insertExternalImage,
    uploadExternalImage,
    insertGrid,
    isSearchingPexels,
    pexelsResults,
    setPexelsResults,
    pexelsPage,
    handleExternalSearch,
    pexelsApiKey,
    pixabayApiKey,
    unsplashAccessKey,
    isTrafficOptimized,
    setIsTrafficOptimized,
    performanceMode,
    setPerformanceMode,
    pexelsSettings,
    setPexelsSettings,
    isGallerySettingsCollapsed,
    setIsGallerySettingsCollapsed,
    gridLayout,
    setGridLayout,
    gridWithCaptions,
    setGridWithCaptions,
    singleCaptionAlign,
    setSingleCaptionAlign,
    isTextWrapEnabled,
    setIsTextWrapEnabled,
    isExifEnabled,
    setIsExifEnabled,
    imageInsertFormat,
    setImageInsertFormat,
    isUploading,
    fileInputRef,
    prepareGalleryUpload,
    sourceInput,
    setSourceInput,
    parseImages,
  } = props;

  return (
    <AnimatePresence>
      {isSidebarOpen && (
        <m.aside
          key="sidebar-motion-aside"
          data-tour="drafts-media"
          {...getSidebarMotionConfig()}
          className={cn(
            'border-r border-token surface-sidebar flex flex-col h-full transition-all duration-300 overflow-visible',
            isMobileLayout ? 'z-40 absolute pb-16 shadow-2xl' : 'z-30 relative pb-0 shadow-none',
            isGalleryCollapsed ? 'w-16' : 'w-[clamp(20rem,25vw,30rem)]',
          )}
        >
          <div className="flex flex-col flex-1 overflow-hidden custom-scrollbar">
            <section className={cn('flex flex-col flex-1 min-h-0 overflow-hidden py-2', isGalleryCollapsed ? 'px-1' : 'px-4')}>
              <SidebarGalleryTabsHeader
                isGalleryCollapsed={isGalleryCollapsed}
                setIsGalleryCollapsed={setIsGalleryCollapsed}
                galleryMode={galleryMode}
                toggleGalleryMode={toggleGalleryMode}
                galleryView={galleryView}
                setGalleryView={setGalleryView}
                pexelsApiKey={pexelsApiKey}
                pixabayApiKey={pixabayApiKey}
                unsplashAccessKey={unsplashAccessKey}
                t={t}
              />

              {!isGalleryCollapsed && (
                <SidebarGalleryControlsPanel
                  galleryMode={galleryMode}
                  isGallerySettingsCollapsed={isGallerySettingsCollapsed}
                  setIsGallerySettingsCollapsed={setIsGallerySettingsCollapsed}
                  isUploading={isUploading}
                  fileInputRef={fileInputRef}
                  prepareGalleryUpload={prepareGalleryUpload}
                  imageInsertFormat={imageInsertFormat}
                  setImageInsertFormat={setImageInsertFormat}
                  pexelsSettings={pexelsSettings}
                  setPexelsSettings={setPexelsSettings}
                  authType={authType}
                  username={username}
                  selectedVaultUser={selectedVaultUser}
                  imageUploadAccount={imageUploadAccount}
                  setImageUploadAccount={setImageUploadAccount}
                  keychainAccounts={keychainAccounts}
                  vaultAccounts={vaultAccounts}
                  onSelectAccount={onSelectAccount}
                  onAddKeychainAccount={addKeychainAccount}
                  onOpenVaultManager={() => setActiveModal('keys')}
                  setActiveModal={setActiveModal}
                  pexelsResults={pexelsResults}
                  setPexelsResults={setPexelsResults}
                  notify={notify}
                  performanceMode={performanceMode}
                  setPerformanceMode={setPerformanceMode}
                  isTrafficOptimized={isTrafficOptimized}
                  setIsTrafficOptimized={setIsTrafficOptimized}
                  isExifEnabled={isExifEnabled}
                  setIsExifEnabled={setIsExifEnabled}
                  isTextWrapEnabled={isTextWrapEnabled}
                  setIsTextWrapEnabled={setIsTextWrapEnabled}
                  gridWithCaptions={gridWithCaptions}
                  setGridWithCaptions={setGridWithCaptions}
                  singleCaptionAlign={singleCaptionAlign}
                  setSingleCaptionAlign={setSingleCaptionAlign}
                  insertGrid={insertGrid}
                  images={images}
                  selectedCachedUrls={selectedCachedUrls}
                  gridLayout={gridLayout}
                  setGridLayout={setGridLayout}
                  gallerySearch={gallerySearch}
                  setGallerySearch={setGallerySearch}
                  handleExternalSearch={handleExternalSearch}
                  isSearchingPexels={isSearchingPexels}
                  localSort={localSort}
                  setLocalSort={setLocalSort}
                  t={t}
                />
              )}

              <SidebarMediaResultsList
                isGalleryCollapsed={isGalleryCollapsed}
                galleryMode={galleryMode}
                galleryView={galleryView}
                isTrafficOptimized={isTrafficOptimized}
                filteredLocalImages={filteredLocalImages}
                localSort={localSort}
                images={images}
                setImages={setImages}
                toggleImageSelection={toggleImageSelection}
                moveImageLocal={moveImageLocal}
                deleteLocalImage={deleteLocalImage}
                insertImage={insertImage}
                uploadExternalImage={uploadExternalImage}
                filteredCachedImages={filteredCachedImages}
                cachedFilter={cachedFilter}
                setCachedFilter={setCachedFilter}
                cachedSort={cachedSort}
                setCachedSort={setCachedSort}
                selectedCachedUrls={selectedCachedUrls}
                toggleCachedSelection={toggleCachedSelection}
                selectAllCached={selectAllCached}
                clearCachedSelection={clearCachedSelection}
                deleteSingleCachedImage={deleteSingleCachedImage}
                deleteSelectedCachedImages={deleteSelectedCachedImages}
                insertGrid={insertGrid}
                pexelsResults={pexelsResults}
                setPexelsResults={setPexelsResults}
                insertExternalImage={insertExternalImage}
                isSearchingPexels={isSearchingPexels}
                gallerySearch={gallerySearch}
                pexelsPage={pexelsPage}
                handleExternalSearch={handleExternalSearch}
                sourceInput={sourceInput}
                setSourceInput={setSourceInput}
                parseImages={parseImages}
                t={t}
              />
            </section>
          </div>
        </m.aside>
      )}
    </AnimatePresence>
  );
};
