import React from 'react';
import { DocReaderSettings, DocReaderSource } from './types';
import { 
  Bookmark, ListTree, Sliders, Maximize2, Minimize2, Edit3, X
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useEditorStore } from '../../store';
import { getTranslation, TranslationKey } from '../../locales';

interface DocReaderToolbarProps {
  source: DocReaderSource;
  settings: DocReaderSettings;
  scrollProgress: number;
  headingsCount: number;
  isFullScreen: boolean;
  onToggleFullScreen: () => void;
  onOpenSourceDrawer: () => void;
  onOpenTOC: () => void;
  onOpenSettings: () => void;
  onEditDocument: (mode?: 'visual' | 'markdown') => void;
  onExitReadingMode: () => void;
}

export const DocReaderToolbar: React.FC<DocReaderToolbarProps> = ({
  source,
  settings,
  scrollProgress,
  headingsCount,
  isFullScreen,
  onToggleFullScreen,
  onOpenSourceDrawer,
  onOpenTOC,
  onOpenSettings,
  onEditDocument,
  onExitReadingMode
}) => {
  const currentLang = useEditorStore(s => s.currentLang);
  const t = (key: TranslationKey) => getTranslation(currentLang, key);
  const isLight = settings.theme === 'paper' || settings.theme === 'sepia';
  const isSepia = settings.theme === 'sepia';

  return (
    <div className={cn(
      "sticky top-0 z-30 w-full border-b backdrop-blur-md transition-colors",
      isSepia
        ? "bg-[#f4ecd8]/90 text-[#433422] border-[#dfd2be]"
        : isLight
        ? "bg-[#fdfdfd]/90 text-[#262626] border-[#e5e5e5]"
        : settings.theme === 'oled'
        ? "bg-black/90 text-[#f5f5f5] border-[#27272a]"
        : "bg-[var(--bg-sidebar)]/90 text-primary border-token"
    )}>
      {/* Top Scroll Progress Line */}
      {settings.showProgress && (
        <div className="w-full h-0.5 bg-transparent overflow-hidden">
          <div 
            className="h-full bg-cyan-500 transition-all duration-150 ease-out shadow-[0_0_8px_rgba(6,182,212,0.5)]"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>
      )}

      {/* Main Bar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-13 flex items-center justify-between gap-2">
        {/* Left: Source Selector Badge */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            data-drawer-trigger="source"
            onClick={onOpenSourceDrawer}
            className={cn(
              "flex items-center gap-2 py-1.5 px-2.5 rounded-xl border text-xs font-medium transition-all max-w-[180px] sm:max-w-xs truncate",
              isSepia
                ? "bg-[#ebdeca] border-[#dfd2be] hover:bg-[#e4d5be] text-[#433422]"
                : isLight
                ? "bg-[#f5f5f5] border-[#e5e5e5] hover:bg-[#e5e5e5]/70 text-[#404040]"
                : "bg-[var(--bg-card)]/80 border-token hover:surface-card-hover text-primary"
            )}
            title={t('readerChangeSourceTitle')}
          >
            <Bookmark size={14} className="text-cyan-500 shrink-0" />
            <span className="truncate">
              {source.type === 'draft' ? `${t('readerSourceDraftPrefix')}: ${source.title}` : source.type === 'file' ? `${t('readerSourceFilePrefix')}: ${source.fileName}` : t('readerSourceCurrentDoc')}
            </span>
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* TOC Button */}
          {headingsCount > 0 && (
            <button
              type="button"
              data-drawer-trigger="toc"
              onClick={onOpenTOC}
              className={cn(
                "p-2 rounded-xl transition-colors relative",
                isSepia
                  ? "hover:bg-[#e6d8be] text-[#6e583c]"
                  : isLight
                  ? "hover:bg-[#f5f5f5] text-[#525252]"
                  : "hover:surface-card text-secondary"
              )}
              title={t('readerTocHeader')}
            >
              <ListTree size={18} />
              <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-cyan-600 text-[10px] font-bold text-on-accent rounded-full">
                {headingsCount}
              </span>
            </button>
          )}

          {/* Settings Menu Button */}
          <button
            type="button"
            onClick={onOpenSettings}
            className={cn(
              "p-2 rounded-xl transition-colors",
              isSepia
                ? "hover:bg-[#e6d8be] text-[#6e583c]"
                : isLight
                ? "hover:bg-[#f5f5f5] text-[#525252]"
                : "hover:surface-card text-secondary"
            )}
            title={t('readerAppearanceTitle')}
          >
            <Sliders size={18} />
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={onToggleFullScreen}
            className={cn(
              "p-2 rounded-xl transition-colors hidden sm:flex",
              isSepia
                ? "hover:bg-[#e6d8be] text-[#6e583c]"
                : isLight
                ? "hover:bg-[#f5f5f5] text-[#525252]"
                : "hover:surface-card text-secondary"
            )}
            title={isFullScreen ? t('readerFullscreenExit') : t('readerFullscreenEnter')}
          >
            {isFullScreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>

          <div className="w-px h-5 bg-current/15 mx-1" />

          {/* Primary Action: Edit Document */}
          <button
            type="button"
            onClick={() => onEditDocument('visual')}
            className="py-1.5 px-3 bg-cyan-600 hover:bg-cyan-500 active:scale-98 text-on-accent rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
            title={t('readerEditDocTitle')}
          >
            <Edit3 size={14} />
            <span className="hidden sm:inline">{t('readerEditDocBtn')}</span>
          </button>

          {/* Close Reading Mode */}
          <button
            type="button"
            onClick={onExitReadingMode}
            className={cn(
              "p-2 rounded-xl transition-colors",
              isSepia
                ? "hover:bg-[#e6d8be] text-[#6e583c]"
                : isLight
                ? "hover:bg-[#f5f5f5] text-[#525252]"
                : "hover:surface-card text-secondary"
            )}
            title={t('readerCloseModeTitle')}
          >
            <X size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};
