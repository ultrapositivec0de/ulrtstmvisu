import React, { useEffect } from 'react';
import { Eye, EyeOff, MoveVertical, Maximize2, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useDeviceStore } from '../../store/deviceStore';
import { useLightboxStore } from '../../store/lightboxStore';
import { useEditorStore } from '../../store';
import { useAppUIStore } from '../../store/appUIStore';
import { hydrateCachedImagesInContainer, resolveCanonicalImgFromElement } from '../../services/imageCacheDb';

export interface PreviewPaneProps {
  previewRef?: React.RefObject<any>;
  previewPaneRef?: React.RefObject<any>;
  activeMobileTab: string;
  isLivePreviewEnabled?: boolean;
  isFullScreen?: boolean;
  toggleLivePreview?: () => void;
  syncScrollEnabled?: boolean;
  setSyncScrollEnabled?: (enabled: boolean) => void;
  toggleFullScreen?: () => void;
  widgetPos: string;
  lang: string;
  t: (key: any) => string;
  editorMode?: string;
}

export const PreviewPane: React.FC<PreviewPaneProps> = ({
  previewRef,
  previewPaneRef,
  activeMobileTab,
  isLivePreviewEnabled,
  isFullScreen,
  toggleLivePreview,
  syncScrollEnabled,
  setSyncScrollEnabled,
  toggleFullScreen,
  widgetPos,
  lang,
  t,
  editorMode
}) => {
  const isMobileLayout = useDeviceStore(s => s.isMobileLayout);
  const storeIsLivePreviewEnabled = useEditorStore(s => s.isLivePreviewEnabled);
  const storeToggleLivePreview = useEditorStore(s => s.toggleLivePreview);
  const storeSyncScrollEnabled = useEditorStore(s => s.syncScrollEnabled);
  const storeSetSyncScrollEnabled = useEditorStore(s => s.setSyncScrollEnabled);
  const storeIsFullScreen = useAppUIStore(s => s.isFullScreen);
  const storeToggleFullScreen = useAppUIStore(s => s.toggleFullScreen);

  const livePreview = isLivePreviewEnabled ?? storeIsLivePreviewEnabled;
  const handleToggleLivePreview = toggleLivePreview ?? storeToggleLivePreview;
  const syncScroll = syncScrollEnabled ?? storeSyncScrollEnabled;
  const handleSetSyncScroll = setSyncScrollEnabled ?? storeSetSyncScrollEnabled;
  const fullScreen = isFullScreen ?? storeIsFullScreen;
  const handleToggleFullScreen = toggleFullScreen ?? storeToggleFullScreen;

  useEffect(() => {
    const pane = document.getElementById('steem-preview-pane');
    if (!pane) return;

    const runHydration = () => {
      hydrateCachedImagesInContainer(pane, { cacheOnLoad: false }).catch(() => {});
    };

    runHydration();
    const observer = new MutationObserver(() => {
      runHydration();
    });
    observer.observe(pane, { childList: true, subtree: true });

    const onCacheUpdated = () => runHydration();
    window.addEventListener('steem-image-cache-updated', onCacheUpdated);

    return () => {
      observer.disconnect();
      window.removeEventListener('steem-image-cache-updated', onCacheUpdated);
    };
  }, [livePreview, editorMode]);

  return (
    <div 
      ref={previewRef}
      className={cn(
        "flex-1 flex flex-col min-w-0 surface-sidebar relative",
        editorMode === 'reading' 
          ? "hidden" 
          : (isMobileLayout 
              ? (activeMobileTab === 'preview' ? "flex" : "hidden")
              : (livePreview ? "flex" : "hidden")),
        fullScreen && "surface-main p-4 lg:p-12 overflow-y-auto fixed inset-0 z-[250]"
      )}
    >
      <div className="absolute top-4 right-4 z-10 flex gap-2">
        <div className="flex p-1 surface-card rounded-xl border border-token gap-1 shrink-0">
          <button
            onClick={handleToggleLivePreview}
            className={cn(
              "p-1.5 rounded-lg transition-colors",
              livePreview ? "bg-cyan-600 text-on-accent shadow-none" : "bg-red-950 text-red-400 border border-red-500/30"
            )}
            title={t('toggleLivePreview')}
          >
            {livePreview ? <Eye size={20} /> : <EyeOff size={20} />}
          </button>
          <div className="w-px h-4 bg-[var(--border-color)] mx-0.5 my-auto" />
          <button
            onClick={() => handleSetSyncScroll(!syncScroll)}
            className={cn(
              "p-1.5 rounded-lg transition-colors",
              syncScroll ? "bg-cyan-600 text-on-accent shadow-none" : "text-muted-token hover:text-primary"
            )}
            title={t('syncScroll')}
          >
            <MoveVertical size={20} />
          </button>
          <div className="w-px h-4 bg-[var(--border-color)] mx-0.5 my-auto" />
          <button
            onClick={handleToggleFullScreen}
            className={cn(
              "p-1.5 rounded-lg transition-colors",
              fullScreen ? "bg-amber-600 text-white shadow-none" : "text-muted-token hover:text-primary"
            )}
            title={t('fullscreen')}
          >
            {fullScreen ? <X size={20} /> : <Maximize2 size={20} />}
          </button>
        </div>
      </div>

      <div 
        ref={previewPaneRef}
        onClick={(e) => {
          const target = e.target as HTMLElement | null;
          if (!target) return;
          const img = target.tagName === 'IMG' ? (target as HTMLImageElement) : target.closest('img');
          const canonical = img ? resolveCanonicalImgFromElement(img) : '';
          if (img && canonical) {
            e.preventDefault();
            e.stopPropagation();
            useLightboxStore.getState().openLightbox(canonical, img.alt || '');
          }
        }}
        className={cn(
          "flex-1 overflow-y-auto p-4 sm:p-8 custom-scrollbar [&_img]:cursor-zoom-in [&_img]:transition-transform hover:[&_img]:opacity-95",
          isFullScreen && "h-full max-w-4xl mx-auto"
        )}
        style={{
          paddingBottom:
            widgetPos === 'bottom'
              ? 'var(--editor-bottom-clearance, calc(var(--widget-actual-height, 3rem) + 1rem + var(--editor-widget-gap, 1rem)))'
              : 'calc(var(--active-footer-height, 0px) + env(safe-area-inset-bottom, 0px) + var(--browser-bottom-inset, 0px) + var(--editor-widget-gap, 1rem))',
        }}
      >
        <div id="steem-preview-pane" className="max-w-3xl mx-auto" />
      </div>
    </div>
  );
};

export default PreviewPane;
