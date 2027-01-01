import React from 'react';
import { cn } from '../../lib/utils';
import {
  Eye, Terminal, BookOpen, Minimize2, Maximize2, RefreshCw, EyeOff, Sparkles, Type,
  ListTree, FolderOpen, Undo2, Redo2
} from 'lucide-react';
import { useHistoryStore } from '../../store/historyStore';
import { useUiOverlayStore } from '../../store/uiOverlayStore';
import { AudioControlWidget } from '../audio/AudioControlWidget';
import { EditorSpacingPopover } from './EditorSpacingPopover';

export interface EditorTopBarProps {
  editorMode: 'visual' | 'markdown' | 'reading';
  handleSetEditorMode: (mode: 'visual' | 'markdown' | 'reading') => void;
  isTOCOpen: boolean;
  setIsTOCOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isSourceDrawerOpen: boolean;
  setIsSourceDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  isEditorFullScreen: boolean;
  toggleEditorFullScreen: () => void;
  onDemandSyncEnabled: boolean;
  setOnDemandSyncEnabled: (val: boolean) => void;
  isLivePreviewEnabled: boolean;
  toggleLivePreview: () => void;
  beautifyEnabled: boolean;
  setBeautifyEnabled: (val: boolean) => void;
  neonTextColored: boolean;
  setNeonTextColored: (val: boolean) => void;
  typingSound?: any;
  onOpenAudioPresetsModal?: () => void;
  isSpacingMenuOpen: boolean;
  setIsSpacingMenuOpen: (val: boolean) => void;
  wysiwygSpacing: number;
  setWysiwygSpacing: (val: number) => void;
  editorFontSize: number;
  setEditorFontSize: (val: number) => void;
  toolbarIconSize: number;
  setToolbarIconSize: (val: number) => void;
  visualStyle: string;
  isDarkMode: boolean;
  notify: (msg: string, type?: any) => void;
  performUndo?: () => Promise<boolean> | boolean;
  performRedo?: () => Promise<boolean> | boolean;
  t: (key: any) => string;
}

export const EditorTopBar: React.FC<EditorTopBarProps> = ({
  editorMode,
  handleSetEditorMode,
  isTOCOpen,
  setIsTOCOpen,
  isSourceDrawerOpen,
  setIsSourceDrawerOpen,
  isEditorFullScreen,
  toggleEditorFullScreen,
  onDemandSyncEnabled,
  setOnDemandSyncEnabled,
  isLivePreviewEnabled,
  toggleLivePreview,
  beautifyEnabled,
  setBeautifyEnabled,
  neonTextColored,
  setNeonTextColored,
  typingSound,
  onOpenAudioPresetsModal,
  isSpacingMenuOpen,
  setIsSpacingMenuOpen,
  wysiwygSpacing,
  setWysiwygSpacing,
  editorFontSize,
  setEditorFontSize,
  toolbarIconSize,
  setToolbarIconSize,
  visualStyle,
  isDarkMode,
  notify,
  performUndo,
  performRedo,
  t,
}) => {
  const canUndo = useHistoryStore((s) => s.canUndo);
  const canRedo = useHistoryStore((s) => s.canRedo);
  const widgetPos = useUiOverlayStore((s) => s.widgetPos);
  return (
    <div className="flex items-center justify-between px-4 py-2 border-b border-token surface-sidebar shrink-0 select-none relative transition-colors">
      <div className="flex items-center gap-2">
        <div data-tour="editor-modes" className="flex p-0.5 rounded-lg border border-token surface-main shrink-0 shadow-inner transition-colors">
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleSetEditorMode('visual')}
            className={cn(
              "px-3 py-1 text-[10px] sm:text-xs font-bold rounded transition-colors flex items-center gap-1.5",
              editorMode === 'visual'
                ? "bg-cyan-600 text-on-accent shadow-sm"
                : "text-muted-token hover:text-primary"
            )}
          >
            <Eye size={12} />
            <span className={cn(isLivePreviewEnabled ? "hidden xl:inline" : "hidden sm:inline")}>
              {t('visualEditor')}
            </span>
          </button>
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleSetEditorMode('markdown')}
            className={cn(
              "px-3 py-1 text-[10px] sm:text-xs font-bold rounded transition-colors flex items-center gap-1.5",
              editorMode === 'markdown'
                ? "bg-cyan-600 text-on-accent shadow-sm"
                : "text-muted-token hover:text-primary"
            )}
          >
            <Terminal size={12} />
            <span className={cn(isLivePreviewEnabled ? "hidden xl:inline" : "hidden sm:inline")}>
              {t('markdownCode')}
            </span>
          </button>
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleSetEditorMode('reading')}
            className={cn(
              "px-3 py-1 text-[10px] sm:text-xs font-bold rounded transition-colors flex items-center gap-1.5",
              editorMode === 'reading'
                ? "bg-cyan-600 text-on-accent shadow-sm"
                : "text-muted-token hover:text-primary"
            )}
            title={t('modeReadingSwitchTitle')}
          >
            <BookOpen size={12} />
            <span className={cn(isLivePreviewEnabled ? "hidden xl:inline" : "hidden sm:inline")}>
              {t('modeReading')}
            </span>
          </button>

          {editorMode === 'reading' && (
            <div className="flex items-center gap-1 ml-1 pl-1.5 border-l border-subtle-token">
              <button
                data-drawer-trigger="toc"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setIsTOCOpen(prev => !prev)}
                className={cn(
                  "px-2 py-1 text-[10px] sm:text-xs font-bold rounded transition-colors flex items-center gap-1 border",
                  isTOCOpen
                    ? "bg-cyan-600 text-on-accent border-cyan-500 shadow-sm"
                    : "surface-sidebar border-token text-secondary hover:text-primary hover:surface-card"
                )}
                title={t('docReaderTocTitle')}
              >
                <ListTree size={12} className={isTOCOpen ? "text-on-accent" : "text-cyan-400"} />
                <span className="hidden sm:inline">{t('docReaderTocButton')}</span>
              </button>
              <button
                data-drawer-trigger="source"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setIsSourceDrawerOpen(prev => !prev)}
                className={cn(
                  "px-2 py-1 text-[10px] sm:text-xs font-bold rounded transition-colors flex items-center gap-1 border",
                  isSourceDrawerOpen
                    ? "bg-cyan-600 text-on-accent border-cyan-500 shadow-sm"
                    : "surface-sidebar border-token text-secondary hover:text-primary hover:surface-card"
                )}
                title={t('docReaderSourceTitle')}
              >
                <FolderOpen size={12} className={isSourceDrawerOpen ? "text-on-accent" : "text-cyan-400"} />
                <span className="hidden sm:inline">{t('docReaderSourceButton')}</span>
              </button>
            </div>
          )}

          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={toggleEditorFullScreen}
            className={cn(
              "px-2 py-1 ml-1 rounded transition-colors flex items-center gap-1",
              isEditorFullScreen
                ? "bg-cyan-600 text-on-accent shadow-sm ring-1 ring-cyan-400"
                : "text-muted-token hover:text-cyan-400 hover:surface-card"
            )}
            title={isEditorFullScreen ? t('exitFullscreen') : t('fullscreen')}
          >
            {isEditorFullScreen ? <Minimize2 size={12} className="text-on-accent" /> : <Maximize2 size={12} />}
            {isEditorFullScreen && (
              <span className="text-[10px] font-bold uppercase tracking-wider hidden xs:inline">
                {t('exit')}
              </span>
            )}
          </button>
        </div>

        {/* Real-time sync toggle */}
        <button
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const next = !onDemandSyncEnabled;
            setOnDemandSyncEnabled(next);
            localStorage.setItem('steem_ondemand_sync', String(next));
            notify(
              next ? t('syncOnDemandNotifyOn') : t('syncOnDemandNotifyOff'),
              "success"
            );
          }}
          className={cn(
            "p-1.5 rounded-lg border transition-all flex items-center gap-1.5 text-[10px] sm:text-xs font-bold",
            !onDemandSyncEnabled
              ? "bg-[rgb(var(--accent-color)/0.12)] border-[rgb(var(--accent-color)/0.4)] text-cyan-400 hover:bg-[rgb(var(--accent-color)/0.2)]"
              : "bg-[var(--bg-main)]/40 border-subtle-token text-muted-token hover:text-primary hover:bg-[var(--bg-card)]/60"
          )}
          title={!onDemandSyncEnabled ? t('realtimeSyncActive') : t('enableRealtimeSync')}
        >
          <RefreshCw size={12} className={cn(!onDemandSyncEnabled ? "text-cyan-400" : "text-muted-token")} />
          <span className={cn(isLivePreviewEnabled ? "hidden xl:inline" : "hidden xs:inline")}>
            {t('realtime')}
          </span>
          {!onDemandSyncEnabled && (
            <span className="w-1.5 h-1.5 rounded-full bg-[rgb(var(--accent-color))] shrink-0" />
          )}
        </button>

        {/* Live Preview Toggle */}
        <button
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleLivePreview}
          className={cn(
            "hidden lg:flex p-1.5 rounded-lg border transition-all items-center gap-1.5 text-[10px] sm:text-xs font-bold",
            isLivePreviewEnabled
              ? "bg-[rgb(var(--accent-color)/0.12)] border-[rgb(var(--accent-color)/0.4)] text-cyan-400 hover:bg-[rgb(var(--accent-color)/0.2)]"
              : "bg-[var(--bg-main)]/40 border-subtle-token text-muted-token hover:text-primary hover:bg-[var(--bg-card)]/60"
          )}
          title={t('toggleLivePreview')}
        >
          {isLivePreviewEnabled ? <Eye size={12} className="text-cyan-400" /> : <EyeOff size={12} className="text-muted-token" />}
          <span className={cn(isLivePreviewEnabled ? "hidden xl:inline" : "hidden xs:inline")}>
            {t('preview')}
          </span>
        </button>

        {editorMode !== 'reading' && (performUndo || performRedo) && (
          <div
            className={cn(
              "items-center gap-0.5 rounded-lg border border-subtle-token surface-main p-0.5 shrink-0",
              widgetPos === 'hidden' ? "flex" : "hidden lg:flex"
            )}
          >
            <button
              type="button"
              disabled={!canUndo}
              onMouseDown={(e) => e.preventDefault()}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => { void performUndo?.(); }}
              title={t('editorUndo')}
              aria-label={t('editorUndo')}
              className={cn(
                "p-1.5 rounded transition-colors flex items-center justify-center",
                canUndo
                  ? "text-primary hover:text-cyan-400 hover:surface-card cursor-pointer"
                  : "text-muted-token opacity-40 cursor-not-allowed"
              )}
            >
              <Undo2 size={13} />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onMouseDown={(e) => e.preventDefault()}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => { void performRedo?.(); }}
              title={t('editorRedo')}
              aria-label={t('editorRedo')}
              className={cn(
                "p-1.5 rounded transition-colors flex items-center justify-center",
                canRedo
                  ? "text-primary hover:text-cyan-400 hover:surface-card cursor-pointer"
                  : "text-muted-token opacity-40 cursor-not-allowed"
              )}
            >
              <Redo2 size={13} />
            </button>
          </div>
        )}

        {/* Beautification Toggle */}
        <button
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const next = !beautifyEnabled;
            setBeautifyEnabled(next);
            notify(
              next ? t('beautifyNotifyOn') : t('beautifyNotifyOff'),
              "success"
            );
          }}
          className={cn(
            "p-1.5 rounded-lg border transition-all flex items-center gap-1.5 text-[10px] sm:text-xs font-bold",
            beautifyEnabled
              ? "bg-[rgb(var(--accent-color)/0.12)] border-[rgb(var(--accent-color)/0.4)] text-cyan-400 hover:bg-[rgb(var(--accent-color)/0.2)]"
              : "bg-[var(--bg-main)]/40 border-subtle-token text-muted-token hover:text-primary hover:bg-[var(--bg-card)]/60"
          )}
          title={beautifyEnabled ? t('beautifyActiveTitle') : t('enableBeautifyTitle')}
        >
          <Sparkles size={12} className={cn(beautifyEnabled ? "text-cyan-400" : "text-muted-token")} />
          <span className={cn(isLivePreviewEnabled ? "hidden xl:inline" : "hidden xs:inline")}>
            {t('beautify')}
          </span>
          {beautifyEnabled && (
            <span className="w-1.5 h-1.5 rounded-full bg-[rgb(var(--accent-color))] shrink-0" />
          )}
        </button>

        {/* Neon Editor Text Color Toggle */}
        {visualStyle === 'neon' && (
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const next = !neonTextColored;
              setNeonTextColored(next);
              notify(
                next ? t('neonTextNotifyOn') : t('neonTextNotifyOff'),
                "success"
              );
            }}
            className={cn(
              "p-1.5 rounded-lg border transition-all flex items-center gap-1.5 text-[10px] sm:text-xs font-bold",
              neonTextColored
                ? "bg-[rgb(var(--accent-color)/0.12)] border-[rgb(var(--accent-color)/0.4)] text-cyan-400 hover:bg-[rgb(var(--accent-color)/0.2)]"
                : "bg-[var(--bg-main)]/40 border-subtle-token text-muted-token hover:text-primary hover:bg-[var(--bg-card)]/60"
            )}
            title={neonTextColored ? t('colorTextActiveTitle') : t('enableColorTextTitle')}
          >
            <Type size={12} className={cn(neonTextColored ? "text-cyan-400" : "text-muted-token")} />
            <span className={cn(isLivePreviewEnabled ? "hidden xl:inline" : "hidden xs:inline")}>
              {t('color')}
            </span>
            {neonTextColored && (
              <span className="w-1.5 h-1.5 rounded-full bg-[rgb(var(--accent-color))] shrink-0" />
            )}
          </button>
        )}

        {/* Audio Typing Synth Widget */}
        {typingSound && onOpenAudioPresetsModal && (
          <AudioControlWidget
            sound={typingSound}
            onOpenPresetsModal={onOpenAudioPresetsModal}
            visualStyle={visualStyle}
            isDarkMode={isDarkMode}
          />
        )}

        <EditorSpacingPopover
          isSpacingMenuOpen={isSpacingMenuOpen}
          setIsSpacingMenuOpen={setIsSpacingMenuOpen}
          isLivePreviewEnabled={isLivePreviewEnabled}
          beautifyEnabled={beautifyEnabled}
          setBeautifyEnabled={setBeautifyEnabled}
          wysiwygSpacing={wysiwygSpacing}
          setWysiwygSpacing={setWysiwygSpacing}
          editorFontSize={editorFontSize}
          setEditorFontSize={setEditorFontSize}
          toolbarIconSize={toolbarIconSize}
          setToolbarIconSize={setToolbarIconSize}
          t={t}
        />
      </div>
    </div>
  );
};
