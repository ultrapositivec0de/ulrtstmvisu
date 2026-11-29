import React from 'react';
import {
  PanelLeftOpen,
  PanelLeftClose,
  Lock,
  LayoutGrid,
  List as ListIcon
} from 'lucide-react';
import { cn } from '../../lib/utils';

export type SidebarGalleryMode = 'local' | 'cached' | 'pexels' | 'pixabay' | 'unsplash';

interface SidebarGalleryTabsHeaderProps {
  isGalleryCollapsed: boolean;
  setIsGalleryCollapsed: (collapsed: boolean) => void;
  galleryMode: SidebarGalleryMode;
  toggleGalleryMode: (mode: SidebarGalleryMode) => void;
  galleryView: 'grid' | 'list';
  setGalleryView: (view: 'grid' | 'list') => void;
  pexelsApiKey: string | null;
  pixabayApiKey: string | null;
  unsplashAccessKey: string | null;
  t: (key: any) => string;
}

export const SidebarGalleryTabsHeader: React.FC<SidebarGalleryTabsHeaderProps> = ({
  isGalleryCollapsed,
  setIsGalleryCollapsed,
  galleryMode,
  toggleGalleryMode,
  galleryView,
  setGalleryView,
  pexelsApiKey,
  pixabayApiKey,
  unsplashAccessKey,
  t
}) => {
  return (
    <>
      <div className={cn("flex items-center mb-3 shrink-0", isGalleryCollapsed ? "justify-center" : "justify-between")}>
        {!isGalleryCollapsed && <span className="text-[10px] font-bold uppercase tracking-widest text-muted-token">{t('gallery')}</span>}
        <button
          onClick={() => setIsGalleryCollapsed(!isGalleryCollapsed)}
          className="p-1.5 rounded-lg bg-[var(--bg-card)]/50 hover:surface-card text-muted-token hover:text-primary transition-colors"
          title={isGalleryCollapsed ? t('expandGallery') : t('collapseGallery')}
        >
          {isGalleryCollapsed ? (
            <PanelLeftOpen className="shrink-0" style={{ width: 'var(--gallery-icon-size, 16px)', height: 'var(--gallery-icon-size, 16px)' }} />
          ) : (
            <PanelLeftClose className="shrink-0" style={{ width: 'var(--gallery-icon-size, 16px)', height: 'var(--gallery-icon-size, 16px)' }} />
          )}
        </button>
      </div>

      {!isGalleryCollapsed && (
        <div className="flex items-center gap-2 mb-3 border-b border-token pb-2 shrink-0 overflow-x-auto no-scrollbar">
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggleGalleryMode('local')}
            className={cn(
              "text-[10px] font-bold uppercase tracking-widest transition-colors shrink-0",
              galleryMode === 'local' ? "text-cyan-400" : "text-muted-token hover:text-primary"
            )}
          >
            {t('gallery')}
          </button>
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => toggleGalleryMode('cached')}
            className={cn(
              "text-[10px] font-bold uppercase tracking-widest transition-colors shrink-0",
              galleryMode === 'cached' ? "text-cyan-400" : "text-muted-token hover:text-primary"
            )}
          >
            {t('galleryCachedTab')}
          </button>
          <div className="w-px h-3 bg-[var(--border-color)] shrink-0" />
          {[
            { id: 'pexels', label: 'Pexels', key: pexelsApiKey },
            { id: 'pixabay', label: 'Pixabay', key: pixabayApiKey },
            { id: 'unsplash', label: 'Unsplash', key: unsplashAccessKey }
          ].map(srv => (
            <button
              key={srv.id}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggleGalleryMode(srv.id as SidebarGalleryMode)}
              className={cn(
                "text-[10px] font-bold uppercase tracking-widest transition-colors flex items-center gap-1 shrink-0",
                galleryMode === srv.id ? "text-cyan-400" : "text-muted-token hover:text-primary"
              )}
            >
              {srv.label}
              {!srv.key && <Lock size={8} className="text-muted-token opacity-70" />}
            </button>
          ))}
          <div className="flex-1" />
          <div className="flex items-center gap-1 shrink-0">
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setGalleryView('grid')}
              className={cn("p-1 rounded flex items-center justify-center", galleryView === 'grid' ? "text-cyan-400 bg-cyan-400/10" : "text-muted-token opacity-70")}
            >
              <LayoutGrid className="shrink-0" style={{ width: 'var(--gallery-icon-size, 14px)', height: 'var(--gallery-icon-size, 14px)' }} />
            </button>
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setGalleryView('list')}
              className={cn("p-1 rounded flex items-center justify-center", galleryView === 'list' ? "text-cyan-400 bg-cyan-400/10" : "text-muted-token opacity-70")}
            >
              <ListIcon className="shrink-0" style={{ width: 'var(--gallery-icon-size, 14px)', height: 'var(--gallery-icon-size, 14px)' }} />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
