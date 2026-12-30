import React, { Suspense } from 'react';
import { Loader2, Settings } from 'lucide-react';
import { BaseModal } from './BaseModal';
import { cn } from '../../lib/utils';
import { Template, ImageItem } from '../../types';
import { UiScalePreset } from '../../hooks/useThemeAndStyles';
import { usePerformanceStore } from '../../store/performanceStore';
import {
  type CacheBreakdown,
  type CacheClearSelection,
  DEFAULT_CACHE_CLEAR_SELECTION,
  getCacheBreakdown,
} from '../../services/cacheManagerService';
import { SettingsAppearanceSection } from './settings/SettingsAppearanceSection';
import { SettingsEditorControlsSection } from './settings/SettingsEditorControlsSection';
import { SettingsUiScaleSection } from './settings/SettingsUiScaleSection';
import { SettingsCacheSection } from './settings/SettingsCacheSection';
import { SettingsBatchBackupSection } from './settings/SettingsBatchBackupSection';

const loadGalleryAndVaultTabs = () => import('./settings/SettingsGalleryAndVaultTabs');
const loadKeysAndPwaTabs = () => import('./settings/SettingsKeysAndPwaTabs');
const loadAboutTab = () => import('./settings/SettingsAboutTab');

const SettingsGalleryTab = React.lazy(() =>
  loadGalleryAndVaultTabs().then((m) => ({ default: m.SettingsGalleryTab })),
);
const SettingsVaultTab = React.lazy(() =>
  loadGalleryAndVaultTabs().then((m) => ({ default: m.SettingsVaultTab })),
);
const SettingsKeysTab = React.lazy(() =>
  loadKeysAndPwaTabs().then((m) => ({ default: m.SettingsKeysTab })),
);
const SettingsPwaTab = React.lazy(() =>
  loadKeysAndPwaTabs().then((m) => ({ default: m.SettingsPwaTab })),
);
const SettingsAboutTab = React.lazy(() =>
  loadAboutTab().then((m) => ({ default: m.SettingsAboutTab })),
);

const preloadSettingsTab = (tab: string) => {
  if (tab === 'gallery' || tab === 'vault') void loadGalleryAndVaultTabs();
  else if (tab === 'keys' || tab === 'pwa') void loadKeysAndPwaTabs();
  else if (tab === 'about') void loadAboutTab();
};

let lastCachedBreakdown: CacheBreakdown | null = null;

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settingsTab: 'general' | 'gallery' | 'vault' | 'keys' | 'about' | 'pwa';
  setSettingsTab: (tab: 'general' | 'gallery' | 'vault' | 'keys' | 'about' | 'pwa') => void;
  lang: string;
  setLang?: (lang: any) => void;
  themeColor: string;
  setThemeColor: (color: string) => void;
  visualStyle: 'standard' | 'neon';
  setVisualStyle: (style: 'standard' | 'neon') => void;
  isDarkMode: boolean;
  neonTextColored: boolean;
  setNeonTextColored: (val: boolean) => void;
  editorFont: string;
  setEditorFont: (font: string) => void;
  editorFontSize: string | number;
  setEditorFontSize: (size: any) => void;
  toolbarIconSize: string | number;
  setToolbarIconSize: (size: any) => void;
  uiScalePreset?: UiScalePreset;
  setUiScalePreset?: (preset: UiScalePreset) => void;
  applyUiScalePreset?: (preset: UiScalePreset) => void;
  headerIconSize?: number;
  setHeaderIconSize?: (size: number) => void;
  headerHeight?: number;
  setHeaderHeight?: (height: number) => void;
  headerHeightAuto?: boolean;
  setHeaderHeightAuto?: (auto: boolean) => void;
  galleryIconSize?: number;
  setGalleryIconSize?: (size: number) => void;
  wysiwygSpacing: string | number;
  setWysiwygSpacing: (spacing: any) => void;
  widgetPos: 'floating' | 'bottom' | 'hidden' | 'left' | 'right';
  setWidgetPos: (pos: any) => void;
  isTrafficOptimized: boolean;
  setIsTrafficOptimized: (val: boolean) => void;
  syncScrollEnabled: boolean;
  setSyncScrollEnabled: (val: boolean) => void;
  performanceMode: boolean;
  setPerformanceMode: (val: boolean) => void;
  showAdvancedSettings: boolean;
  setShowAdvancedSettings: (val: boolean) => void;
  appAgent: string;
  setAppAgent: (val: string) => void;
  imageInsertFormat: 'html' | 'markdown' | string;
  setImageInsertFormat: (format: any) => void;
  unsplashAccessKey: string | null;
  setUnsplashAccessKey: (key: string | null) => void;
  pixabayApiKey: string | null;
  setPixabayApiKey: (key: string | null) => void;
  pexelsApiKey: string | null;
  setPexelsApiKey: (key: string | null) => void;
  pexelsSettings: any;
  setPexelsSettings: React.Dispatch<React.SetStateAction<any>>;
  images: ImageItem[];
  templates: Template[];
  handleClearCache: (selection?: CacheClearSelection, nativePaths?: string[]) => Promise<boolean> | void;
  isUnlocked: boolean;
  vaultAccounts: string[];
  initVault: () => void;
  setActiveModal: (modal: any) => void;
  isPwaInstalled: boolean;
  deferredPrompt?: any;
  handleInstallPwa: () => void;
  setShowPwaInstructionsModal: (val: boolean) => void;
  notify: (msg: string, type?: any) => void;
  confirmDialog: (msg: string) => Promise<boolean>;
  promptDialog: (message: string, defaultValue?: string, title?: string, inputType?: 'text' | 'password') => Promise<string | null>;
  t: (key: any) => string;
}

export const SettingsModal: React.FC<SettingsModalProps> = (props) => {
  const {
    isOpen, onClose, settingsTab, setSettingsTab, lang, setLang,
    themeColor, setThemeColor, visualStyle, setVisualStyle, isDarkMode,
    neonTextColored, setNeonTextColored, editorFont, setEditorFont,
    editorFontSize, setEditorFontSize, toolbarIconSize, setToolbarIconSize,
    uiScalePreset, setUiScalePreset, applyUiScalePreset,
    headerIconSize, setHeaderIconSize, headerHeight, setHeaderHeight,
    headerHeightAuto, setHeaderHeightAuto, galleryIconSize, setGalleryIconSize,
    wysiwygSpacing, setWysiwygSpacing, widgetPos, setWidgetPos,
    isTrafficOptimized, setIsTrafficOptimized, syncScrollEnabled, setSyncScrollEnabled,
    performanceMode, setPerformanceMode, showAdvancedSettings, setShowAdvancedSettings,
    appAgent, setAppAgent, imageInsertFormat, setImageInsertFormat,
    unsplashAccessKey, setUnsplashAccessKey, pixabayApiKey, setPixabayApiKey,
    pexelsApiKey, setPexelsApiKey, pexelsSettings, setPexelsSettings,
    handleClearCache, isUnlocked, vaultAccounts, initVault, setActiveModal,
    isPwaInstalled, deferredPrompt, handleInstallPwa, setShowPwaInstructionsModal,
    notify, confirmDialog, promptDialog, t
  } = props;

  const lowGpuMode = usePerformanceStore((s) => s.lowGpuMode);
  const setLowGpuMode = usePerformanceStore((s) => s.setLowGpuMode);

  const [cacheSelection, setCacheSelection] = React.useState<CacheClearSelection>(() => ({
    ...DEFAULT_CACHE_CLEAR_SELECTION,
  }));
  const [cacheBreakdown, setCacheBreakdown] = React.useState<CacheBreakdown | null>(() => lastCachedBreakdown);
  const [isScanningCache, setIsScanningCache] = React.useState(false);
  const [isClearingCache, setIsClearingCache] = React.useState(false);
  const isMountedRef = React.useRef(true);
  const scanIdRef = React.useRef(0);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      scanIdRef.current += 1;
    };
  }, []);

  const refreshCacheStats = React.useCallback(async () => {
    const currentScanId = ++scanIdRef.current;
    setIsScanningCache(true);
    try {
      const stats = await Promise.race([
        getCacheBreakdown(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 10000)),
      ]);
      if (stats) {
        lastCachedBreakdown = stats;
        if (isMountedRef.current && scanIdRef.current === currentScanId) {
          setCacheBreakdown(stats);
        }
      }
    } catch {
      // ignore scan error
    } finally {
      if (isMountedRef.current && scanIdRef.current === currentScanId) {
        setIsScanningCache(false);
      }
    }
  }, []);

  React.useEffect(() => {
    if (!isOpen) {
      scanIdRef.current += 1;
      setIsClearingCache(false);
      setIsScanningCache(false);
    }
  }, [isOpen]);

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      icon={Settings}
      title={t('settings')}
      modalKey="modal-settings"
      bodyClassName="p-0 flex flex-col flex-1 overflow-hidden"
    >
      <div className="flex border-b border-[var(--border-color)] bg-[var(--bg-main)]/60 overflow-x-auto no-scrollbar shrink-0 px-2 sm:px-4">
        {(['general', 'gallery', 'vault', 'keys', 'about', 'pwa'] as const).map(tab => (
          <button
            key={tab}
            onPointerEnter={() => preloadSettingsTab(tab)}
            onPointerDown={() => preloadSettingsTab(tab)}
            onClick={() => setSettingsTab(tab)}
            className={cn(
              "px-3.5 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer",
              settingsTab === tab
                ? "border-cyan-500 text-cyan-400 bg-cyan-500/5"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)]/50"
            )}
          >
            {t(tab)}
          </button>
        ))}
      </div>

      <div className="p-5 sm:p-6 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar flex-1">
        <Suspense
          fallback={
            <div className="py-10 flex items-center justify-center text-[var(--text-muted)]">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" />
            </div>
          }
        >
        {settingsTab === 'general' && (
          <section className="space-y-6">
            <SettingsAppearanceSection
              lang={lang}
              setLang={setLang}
              performanceMode={performanceMode}
              setPerformanceMode={setPerformanceMode}
              lowGpuMode={lowGpuMode}
              setLowGpuMode={setLowGpuMode}
              visualStyle={visualStyle}
              setVisualStyle={setVisualStyle}
              isDarkMode={isDarkMode}
              neonTextColored={neonTextColored}
              setNeonTextColored={setNeonTextColored}
              editorFont={editorFont}
              setEditorFont={setEditorFont}
              themeColor={themeColor}
              setThemeColor={setThemeColor}
              t={t}
            />
            <SettingsEditorControlsSection
              widgetPos={widgetPos}
              setWidgetPos={setWidgetPos}
              syncScrollEnabled={syncScrollEnabled}
              setSyncScrollEnabled={setSyncScrollEnabled}
              editorFontSize={editorFontSize}
              setEditorFontSize={setEditorFontSize}
              toolbarIconSize={toolbarIconSize}
              setToolbarIconSize={setToolbarIconSize}
              wysiwygSpacing={wysiwygSpacing}
              setWysiwygSpacing={setWysiwygSpacing}
              t={t}
            />
            <SettingsUiScaleSection
              uiScalePreset={uiScalePreset}
              setUiScalePreset={setUiScalePreset}
              applyUiScalePreset={applyUiScalePreset}
              headerIconSize={headerIconSize}
              setHeaderIconSize={setHeaderIconSize}
              headerHeight={headerHeight}
              setHeaderHeight={setHeaderHeight}
              headerHeightAuto={headerHeightAuto}
              setHeaderHeightAuto={setHeaderHeightAuto}
              galleryIconSize={galleryIconSize}
              setGalleryIconSize={setGalleryIconSize}
              t={t}
            />
            <SettingsCacheSection
              cacheSelection={cacheSelection}
              setCacheSelection={setCacheSelection}
              cacheBreakdown={cacheBreakdown}
              isScanningCache={isScanningCache}
              isClearingCache={isClearingCache}
              setIsClearingCache={setIsClearingCache}
              refreshCacheStats={refreshCacheStats}
              handleClearCache={handleClearCache}
              t={t}
            />
            <SettingsBatchBackupSection
              notify={notify}
              t={t}
            />
          </section>
        )}

        {settingsTab === 'gallery' && (
          <SettingsGalleryTab
            imageInsertFormat={imageInsertFormat}
            setImageInsertFormat={setImageInsertFormat}
            isTrafficOptimized={isTrafficOptimized}
            setIsTrafficOptimized={setIsTrafficOptimized}
            pexelsSettings={pexelsSettings}
            setPexelsSettings={setPexelsSettings}
            t={t}
          />
        )}

        {settingsTab === 'vault' && (
          <SettingsVaultTab
            isUnlocked={isUnlocked}
            vaultAccounts={vaultAccounts}
            initVault={initVault}
            onOpenHiddenWallet={() => setActiveModal('hiddenWallet')}
            notify={notify}
            confirmDialog={confirmDialog}
            promptDialog={promptDialog}
            t={t}
          />
        )}

        {settingsTab === 'keys' && (
          <SettingsKeysTab
            isUnlocked={isUnlocked}
            pexelsApiKey={pexelsApiKey}
            setPexelsApiKey={setPexelsApiKey}
            pixabayApiKey={pixabayApiKey}
            setPixabayApiKey={setPixabayApiKey}
            unsplashAccessKey={unsplashAccessKey}
            setUnsplashAccessKey={setUnsplashAccessKey}
            t={t}
          />
        )}

        {settingsTab === 'about' && (
          <SettingsAboutTab
            showAdvancedSettings={showAdvancedSettings}
            setShowAdvancedSettings={setShowAdvancedSettings}
            appAgent={appAgent}
            setAppAgent={setAppAgent}
            onCloseModal={onClose}
            t={t}
          />
        )}

        {settingsTab === 'pwa' && (
          <SettingsPwaTab
            isPwaInstalled={isPwaInstalled}
            deferredPrompt={deferredPrompt}
            handleInstallPwa={handleInstallPwa}
            setShowPwaInstructionsModal={setShowPwaInstructionsModal}
            t={t}
          />
        )}
        </Suspense>
      </div>
    </BaseModal>
  );
};
