import React from 'react';
import {
  Settings,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { getFloatingWidgetStyles } from '../../lib/viewportLayout';
import { useDeviceStore } from '../../store/deviceStore';
import { useEditorStore } from '../../store';
import { useAppUIStore } from '../../store/appUIStore';
import { useModalStore } from '../../store/modalStore';
import { useEditorUiStore } from '../../store/editorUiStore';
import { useFeedbackStore } from '../../store/feedbackStore';
import { useUiOverlayStore } from '../../store/uiOverlayStore';
import { useHistoryStore } from '../../store/historyStore';
import { useTranslation } from '../../hooks/useTranslation';
import { extractMentionsFromContent } from '../../hooks/usePublishingManager';
import { createToolsMap, type ToolItem } from './toolsMap';

const TamedWidgetSettingsMenu = React.lazy(() =>
  import('./TamedWidgetSettingsMenu').then((m) => ({ default: m.TamedWidgetSettingsMenu })),
);

export interface TamedWidgetProps {
  toolsMap?: Record<string, ToolItem>;
  fmt: (prefix: string, suffix?: string) => void;
  fmtLine: (prefix: string) => void;
  handleIndent: (dir?: 'in' | 'out') => void;
  handleLink: () => void;
  importTable: () => void;
  insertAtCursor: (text: string, selectionMode?: 'end' | 'select') => void;
  performUndo?: () => Promise<boolean> | boolean;
  performRedo?: () => Promise<boolean> | boolean;
  performanceMode?: boolean;
  editorPaneRef?: any;
  widgetRef?: any;
  toolbarIconSize?: any;
  offsetTop?: any;
  viewportHeight?: any;
  isKeyboardOpen?: boolean;
  scrollRef?: any;
  handleWidgetAction?: any;
}

export const TamedWidget: React.FC<TamedWidgetProps> = (props) => {
  const { t } = useTranslation();
  const isMobileLayout = useDeviceStore((s) => s.isMobileLayout);
  const activeFormats = useEditorStore((s) => s.activeFormats);
  const activeModal = useModalStore((s) => s.activeModal);
  const setActiveModal = useModalStore((s) => s.setActiveModal);
  const isEditorFullScreen = useAppUIStore((s) => s.isEditorFullScreen);
  const isFullScreen = useAppUIStore((s) => s.isFullScreen);
  const setIsTableSelectorOpen = useModalStore((s) => s.setIsTableSelectorOpen);
  const setIsMiniGalleryOpen = useEditorUiStore((s) => s.setIsMiniGalleryOpen);
  const promptDialog = useFeedbackStore((s) => s.promptDialog);
  const isSidebarOpen = useAppUIStore((s) => s.isSidebarOpen);
  const isWidgetMenuOpen = useEditorUiStore((s) => s.isWidgetMenuOpen);
  const setIsWidgetMenuOpen = useEditorUiStore((s) => s.setIsWidgetMenuOpen);

  const widgetPos = useUiOverlayStore((s) => s.widgetPos);
  const setWidgetPos = useUiOverlayStore((s) => s.setWidgetPos);
  const isWidgetVisible = useUiOverlayStore((s) => s.isWidgetVisible);
  const setIsWidgetVisible = useUiOverlayStore((s) => s.setIsWidgetVisible);
  const widgetNoBorder = useUiOverlayStore((s) => s.widgetNoBorder);
  const setWidgetNoBorder = useUiOverlayStore((s) => s.setWidgetNoBorder);
  const floatingPos = useUiOverlayStore((s) => s.floatingPos);
  const lockedToolsWidth = useUiOverlayStore((s) => s.lockedToolsWidth);
  const setLockedToolsWidth = useUiOverlayStore((s) => s.setLockedToolsWidth);
  const enabledTools = useUiOverlayStore((s) => s.enabledTools);
  const setEnabledTools = useUiOverlayStore((s) => s.setEnabledTools);
  const menuDirection = useUiOverlayStore((s) => s.menuDirection);
  const widgetOpacity = useUiOverlayStore((s) => s.widgetOpacity);
  const setWidgetOpacity = useUiOverlayStore((s) => s.setWidgetOpacity);
  const moveTool = useUiOverlayStore((s) => s.moveTool);
  const toggleTool = useUiOverlayStore((s) => s.toggleTool);
  const canUndo = useHistoryStore((s) => s.canUndo);
  const canRedo = useHistoryStore((s) => s.canRedo);

  const {
    fmt,
    fmtLine,
    handleIndent,
    handleLink,
    importTable,
    insertAtCursor,
    performUndo,
    performRedo,
    performanceMode,
    editorPaneRef,
    widgetRef,
    toolbarIconSize,
    offsetTop,
    viewportHeight,
    isKeyboardOpen = false,
    scrollRef,
    handleWidgetAction = (fn: any) => fn(),
  } = props;

  const TOOLS_MAP: Record<string, ToolItem> = props.toolsMap || createToolsMap({
    fmt,
    fmtLine,
    handleLink,
    handleIndent,
    insertAtCursor,
    importTable,
    setTableSelectorPos: () => {},
    setShowTableSelector: setIsTableSelectorOpen,
    promptDialog,
    setActiveModal,
    extractMentions: extractMentionsFromContent,
    setIsMiniGalleryOpen,
    performUndo,
    performRedo,
    t,
  });

  const isRendered = (isWidgetVisible || widgetPos === 'bottom') && widgetPos !== 'hidden' && !activeModal;
  const isActuallyVisible = isRendered && !(isSidebarOpen && isMobileLayout);

  React.useEffect(() => {
    if (typeof document === 'undefined' || !document.documentElement) return;
    const rootStyle = document.documentElement.style;
    if (!isActuallyVisible) {
      rootStyle.setProperty('--widget-actual-height', '0px');
      return;
    }

    const updateHeight = () => {
      const el = widgetRef?.current as HTMLElement | null;
      const measured = el ? Math.round(el.offsetHeight) : 0;
      if (measured > 0) {
        rootStyle.setProperty('--widget-actual-height', `${measured}px`);
      }
    };

    updateHeight();
    const el = widgetRef?.current as HTMLElement | null;
    if (!el || typeof ResizeObserver === 'undefined') {
      return () => {
        rootStyle.setProperty('--widget-actual-height', '0px');
      };
    }

    const ro = new ResizeObserver(() => {
      updateHeight();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      rootStyle.setProperty('--widget-actual-height', '0px');
    };
  }, [isActuallyVisible, widgetRef, toolbarIconSize, widgetNoBorder]);

  return (
    <>
      {isRendered && (
        <div
          key="steem-widget"
          ref={widgetRef}
          style={getFloatingWidgetStyles({
            widgetPos,
            isMobile: isMobileLayout,
            floatingPos,
            editorPaneEl: editorPaneRef.current,
            widgetEl: widgetRef.current,
            toolbarIconSize,
            offsetTop,
            viewportHeight,
            isKeyboardOpen,
            isFullScreen,
            isEditorFullScreen,
          })}
          className={cn(
            'steem-widget-container z-[150] p-1 items-center gap-1',
            widgetNoBorder
              ? 'shadow-none border-none border-transparent py-0 px-0 surface-sidebar'
              : 'surface-sidebar border border-token rounded-3xl p-1 shadow-none',
            widgetPos === 'floating'
              ? 'fixed'
              : isMobileLayout
              ? 'fixed left-2 right-2 rounded-3xl mx-auto max-w-2xl'
              : 'absolute bottom-4 left-4 right-4 rounded-3xl mx-auto max-w-2xl',
            isSidebarOpen && isMobileLayout ? 'hidden' : 'flex',
          )}
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => scrollRef.current?.scrollBy({ left: -100, behavior: 'smooth' })}
            className={cn(
              'h-[var(--toolbar-btn-size,3rem)] px-1.5 items-center justify-center text-muted-token hover:text-cyan-400 transition-colors',
              isMobileLayout ? 'hidden' : 'flex',
            )}
          >
            <ChevronLeft size={20} className="w-[var(--toolbar-icon-size,1.25rem)] h-[var(--toolbar-icon-size,1.25rem)]" />
          </button>

          <div
            ref={scrollRef}
            onWheel={(e) => {
              if (scrollRef.current) {
                if (e.deltaX !== 0) return;
                e.preventDefault();
                scrollRef.current.scrollBy({ left: e.deltaY > 0 ? 50 : -50 });
              }
            }}
            className="flex items-center flex-nowrap justify-start gap-1.5 overflow-x-auto custom-scrollbar scroll-smooth no-scrollbar px-1 py-0 w-full"
            style={{
              scrollbarWidth: 'none',
              minWidth: isWidgetMenuOpen && lockedToolsWidth ? `${lockedToolsWidth}px` : undefined,
              width: isWidgetMenuOpen && lockedToolsWidth ? `${lockedToolsWidth}px` : undefined,
            }}
          >
            {Array.from(new Set<string>(enabledTools.filter((k: any) => Boolean(k && TOOLS_MAP[k])))).map((key: string, idx: number) => {
              const tool = TOOLS_MAP[key];
              if (!tool) return null;
              const toolTitle = tool.title || (typeof tool.label === 'string' ? tool.label : key);
              const isToolActive =
                key === 'B' ? activeFormats.bold :
                key === 'I' ? activeFormats.italic :
                key === 'S' ? activeFormats.strikethrough :
                key === 'sub' ? activeFormats.sub :
                key === 'sup' ? activeFormats.sup :
                key === 'Inline' ? activeFormats.code :
                key === 'Color' ? activeFormats.phishy :
                false;
              const isDisabled = (key === 'Undo' && !canUndo) || (key === 'Redo' && !canRedo);
              return (
                <button
                  id={`editor-tool-${key}`}
                  data-tool={key}
                  key={`editor-tool-${key}-${idx}`}
                  type="button"
                  title={toolTitle}
                  aria-label={toolTitle}
                  disabled={isDisabled}
                  aria-disabled={isDisabled}
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerEnter={tool.preload}
                  onFocus={tool.preload}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    tool.preload?.();
                  }}
                  onClick={(e) => {
                    if (isDisabled) return;
                    handleWidgetAction(tool.action, e);
                  }}
                  className={cn(
                    'toolbar-btn flex-shrink-0 flex items-center justify-center rounded-xl transition-colors font-bold',
                    isDisabled
                      ? 'opacity-40 cursor-not-allowed text-muted-token bg-transparent'
                      : isToolActive
                      ? 'bg-[rgb(var(--accent-color)/0.16)] text-cyan-400 border border-[rgb(var(--accent-color)/0.35)] shadow-none'
                      : !widgetNoBorder
                      ? 'surface-card hover:surface-card-hover border border-token text-secondary shadow-none'
                      : 'bg-transparent text-muted-token hover:surface-card',
                  )}
                >
                  {tool.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => scrollRef.current?.scrollBy({ left: 100, behavior: 'smooth' })}
            className={cn(
              'h-[var(--toolbar-btn-size,3rem)] px-1.5 items-center justify-center text-muted-token hover:text-cyan-400 transition-colors',
              isMobileLayout ? 'hidden' : 'flex',
            )}
          >
            <ChevronRight size={20} className="w-[var(--toolbar-icon-size,1.25rem)] h-[var(--toolbar-icon-size,1.25rem)]" />
          </button>

          <div className={cn('w-px h-[calc(var(--toolbar-btn-size,3rem)-8px)] bg-[var(--border-color)] mx-1 flex-shrink-0', isMobileLayout ? 'hidden' : 'block')} />

          <div className="relative widget-settings-container">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!isWidgetMenuOpen && typeof document !== 'undefined') {
                  const activeEl = document.activeElement as HTMLElement | null;
                  if (activeEl && (activeEl.id === 'main-editor' || activeEl.classList.contains('wysiwyg-editor') || activeEl.isContentEditable)) {
                    activeEl.blur();
                  }
                }
                if (!isWidgetMenuOpen && scrollRef.current) {
                  setLockedToolsWidth(scrollRef.current.offsetWidth);
                } else {
                  setTimeout(() => setLockedToolsWidth(null), 300);
                }
                setIsWidgetMenuOpen((prev: any) => !prev);
              }}
              className={cn(
                'toolbar-btn flex-shrink-0 flex items-center justify-center rounded-xl transition-all',
                isWidgetMenuOpen
                  ? 'bg-cyan-600 text-on-accent'
                  : !widgetNoBorder
                  ? 'surface-card-hover hover:bg-cyan-600 hover:text-on-accent border border-token'
                  : 'bg-transparent text-muted-token hover:bg-[var(--text-main)]/10',
              )}
            >
              <Settings size={20} />
            </button>

            {isWidgetMenuOpen && (
              <React.Suspense fallback={null}>
                <TamedWidgetSettingsMenu
                  isWidgetMenuOpen={isWidgetMenuOpen}
                  setIsWidgetMenuOpen={setIsWidgetMenuOpen}
                  menuDirection={menuDirection}
                  widgetRef={widgetRef}
                  setLockedToolsWidth={setLockedToolsWidth}
                  widgetOpacity={widgetOpacity}
                  setWidgetOpacity={setWidgetOpacity}
                  widgetNoBorder={widgetNoBorder}
                  setWidgetNoBorder={setWidgetNoBorder}
                  widgetPos={widgetPos}
                  setWidgetPos={setWidgetPos}
                  enabledTools={enabledTools}
                  setEnabledTools={setEnabledTools}
                  TOOLS_MAP={TOOLS_MAP}
                  moveTool={moveTool}
                  toggleTool={toggleTool}
                  t={t}
                />
              </React.Suspense>
            )}
          </div>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsWidgetVisible(false);
            }}
            className={cn(
              'w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-xl transition-all lg:hidden',
              !widgetNoBorder
                ? performanceMode
                  ? 'surface-card-hover hover:bg-red-600 hover:text-on-accent border border-token'
                  : 'bg-[var(--bg-card-hover)]/50 hover:bg-red-600 hover:text-on-accent border border-token'
                : 'bg-transparent text-muted-token hover:bg-red-600/20 hover:text-red-400',
            )}
          >
            <X size={20} />
          </button>
        </div>
      )}
    </>
  );
};
