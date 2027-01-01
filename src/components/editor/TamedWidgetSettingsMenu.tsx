import React from 'react';
import { m, AnimatePresence, LazyMotion, Reorder, useDragControls } from 'motion/react';
import { ChevronDown, ChevronUp, X, Zap, MoveVertical } from 'lucide-react';
import { cn } from '../../lib/utils';
import type { TranslationKey } from '../../locales';
import type { ToolItem } from './toolsMap';
import { STORAGE_KEY_FLOAT_CONFIG } from '../../store/uiOverlayStore';

const loadDomMax = () => import('motion/react').then((res) => res.domMax);

interface ToolReorderRowProps {
  toolKey: string;
  idx: number;
  total: number;
  toolsMap: Record<string, ToolItem>;
  moveTool: (key: string, dir: 'up' | 'down') => void;
  t: (key: TranslationKey) => string;
}

const ToolReorderRow: React.FC<ToolReorderRowProps> = ({
  toolKey,
  idx,
  total,
  toolsMap,
  moveTool,
  t,
}) => {
  const dragControls = useDragControls();
  const tool = toolsMap[toolKey];
  const toolTitle = tool?.title || (typeof tool?.label === 'string' ? tool.label : toolKey);

  return (
    <Reorder.Item
      key={toolKey || `tool-order-${idx}`}
      value={toolKey}
      data-tool={toolKey}
      transition={{ duration: 0.1 }}
      dragListener={false}
      dragControls={dragControls}
      whileDrag={{
        scale: 1.02,
        backgroundColor: "var(--bg-card-hover)",
        borderColor: "rgba(6, 182, 212, 0.3)",
        boxShadow: "0 4px 6px rgba(0,0,0,0.3)",
        zIndex: 200
      }}
      className="flex items-center justify-between bg-[var(--text-main)]/5 border border-subtle-token px-3 py-2.5 rounded-2xl hover:border-cyan-500/10 group relative select-none"
      style={{ touchAction: 'pan-y' }}
    >
      <div className="flex items-center gap-3">
        <div
          onPointerDown={(e) => {
            e.preventDefault();
            dragControls.start(e);
          }}
          className="p-1 cursor-grab active:cursor-grabbing text-muted-token hover:text-cyan-400 touch-none flex items-center justify-center rounded-lg hover:bg-[var(--text-main)]/5"
          title={t('dragToReorder')}
          aria-label={t('dragToolToReorder').replace('{tool}', toolTitle)}
        >
          <MoveVertical size={18} />
        </div>
        <span className="text-[11px] font-bold text-primary" title={toolTitle}>{tool?.label || toolKey}</span>
      </div>
      <div className="flex items-center gap-1.5 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            moveTool(toolKey, 'up');
          }}
          disabled={idx === 0}
          title={t('moveToolUp').replace('{tool}', toolTitle)}
          aria-label={t('moveToolUp').replace('{tool}', toolTitle)}
          className="text-muted-token hover:text-cyan-400 disabled:opacity-0 transition-all p-1"
        >
          <ChevronUp size={20} />
        </button>
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            moveTool(toolKey, 'down');
          }}
          disabled={idx === total - 1}
          title={t('moveToolDown').replace('{tool}', toolTitle)}
          aria-label={t('moveToolDown').replace('{tool}', toolTitle)}
          className="text-muted-token hover:text-cyan-400 disabled:opacity-0 transition-all p-1"
        >
          <ChevronDown size={20} />
        </button>
      </div>
    </Reorder.Item>
  );
};

interface TamedWidgetSettingsMenuProps {
  isWidgetMenuOpen: boolean;
  setIsWidgetMenuOpen: (o: any) => void;
  menuDirection: 'up' | 'down';
  widgetRef?: React.RefObject<HTMLDivElement | null>;
  setLockedToolsWidth?: (width: number | null) => void;
  widgetOpacity: number;
  setWidgetOpacity?: (opacity: number) => void;
  widgetNoBorder?: boolean;
  setWidgetNoBorder?: (noBorder: boolean) => void;
  widgetPos: 'bottom' | 'floating' | 'hidden';
  setWidgetPos: (pos: 'bottom' | 'floating' | 'hidden') => void;
  enabledTools: string[];
  setEnabledTools?: (tools: string[]) => void;
  TOOLS_MAP: Record<string, ToolItem>;
  moveTool?: (key: string, dir: 'up' | 'down') => void;
  toggleTool?: (key: string) => void;
  t: (key: TranslationKey) => string;
}

const blurActiveEditorIfFocused = () => {
  if (typeof document === 'undefined') return;
  const activeEl = document.activeElement as HTMLElement | null;
  if (activeEl && (activeEl.id === 'main-editor' || activeEl.classList.contains('wysiwyg-editor') || activeEl.isContentEditable)) {
    activeEl.blur();
  }
};

export const TamedWidgetSettingsMenu: React.FC<TamedWidgetSettingsMenuProps> = ({
  isWidgetMenuOpen,
  setIsWidgetMenuOpen,
  menuDirection,
  widgetRef,
  setLockedToolsWidth,
  widgetOpacity,
  setWidgetOpacity,
  widgetNoBorder,
  setWidgetNoBorder,
  widgetPos,
  setWidgetPos,
  enabledTools,
  setEnabledTools,
  TOOLS_MAP,
  moveTool,
  toggleTool,
  t
}) => {
  return (
    <LazyMotion features={loadDomMax}>
    <AnimatePresence mode="popLayout">
      {isWidgetMenuOpen && (
        <m.div
          key="widget-settings-menu"
          initial={{ opacity: 0, y: menuDirection === 'down' ? -10 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.1, ease: "easeOut" }}
          className={cn(
            "absolute right-0 w-72 max-w-[calc(100vw-1rem)] border border-subtle-token rounded-3xl overflow-hidden z-[160] flex flex-col surface-sidebar shadow-none",
            menuDirection === 'down' ? "top-full mt-3" : "bottom-full mb-3"
          )}
          style={{
            maxHeight: widgetRef?.current
              ? (menuDirection === 'up'
                ? `${Math.max(200, widgetRef.current.getBoundingClientRect().top - 70)}px`
                : `${Math.max(200, window.innerHeight - widgetRef.current.getBoundingClientRect().bottom - 20)}px`)
              : '80vh'
          }}
        >
          <div className="p-4 border-b border-subtle-token bg-[var(--bg-card)]/20 flex items-center justify-between shrink-0">
            <h3 className="text-[10px] font-bold text-muted-token uppercase tracking-widest flex items-center gap-2">
              <Zap size={16} className="text-cyan-400" /> {t('widgetSettings')}
            </h3>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setTimeout(() => setLockedToolsWidth?.(null), 300);
                setIsWidgetMenuOpen(false);
              }}
              className="p-1.5 hover:bg-[var(--text-main)]/5 rounded-full text-muted-token hover:text-primary transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar pb-8">
            <div className="space-y-4">
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-bold text-muted-token uppercase tracking-wider">{t('widgetOpacity')}</label>
                  <span className="text-[10px] font-mono font-bold text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded-md">{Math.round(widgetOpacity * 100)}%</span>
                </div>
                <input
                  type="range" min="0.1" max="1" step="0.05" value={Number.isFinite(widgetOpacity) ? widgetOpacity : 1}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setWidgetOpacity?.(val);
                    localStorage.setItem('widget_opacity', val.toString());
                  }}
                  className="w-full h-1.5 surface-card rounded-lg appearance-none cursor-pointer accent-cyan-500 opacity-80 hover:opacity-100 transition-opacity"
                />
              </div>

              <div className="flex items-center justify-between bg-[var(--text-main)]/5 p-3 rounded-2xl border border-subtle-token">
                <div className="flex items-center gap-3">
                  <div className={cn("w-2 h-2 rounded-full transition-all duration-500", widgetNoBorder ? "bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.5)]" : "bg-[var(--text-muted)]")} />
                  <span className="text-[10px] font-bold text-primary uppercase tracking-tight">{t('widgetNoBorder')}</span>
                </div>
                <button
                  onClick={() => {
                    const next = !widgetNoBorder;
                    setWidgetNoBorder?.(next);
                    localStorage.setItem('widget_no_border', next.toString());
                  }}
                  className={cn(
                    "w-9 h-5 rounded-full transition-all duration-300 relative",
                    widgetNoBorder ? "bg-cyan-600" : "surface-card-hover"
                  )}
                >
                  <div className={cn(
                    "absolute top-1 w-3 h-3 rounded-full bg-[var(--switch-thumb)] shadow-sm transition-all duration-300",
                    widgetNoBorder ? "left-5" : "left-1"
                  )} />
                </button>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-bold text-muted-token uppercase block tracking-wider">{t('widgetPos')}</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'bottom', label: t('widgetPosBottom') },
                    { id: 'floating', label: t('widgetPosFloating') },
                    { id: 'hidden', label: t('widgetPosHidden') }
                  ].map((pos, idx) => (
                    <button
                      key={`widget-pos-${pos.id}-${idx}`}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        blurActiveEditorIfFocused();
                      }}
                      onClick={() => {
                        blurActiveEditorIfFocused();
                        setWidgetPos(pos.id as any);
                      }}
                      className={cn(
                        "text-[9px] py-2 px-1 rounded-xl border transition-all duration-300 text-center font-bold tracking-tighter truncate",
                        widgetPos === pos.id ? "bg-cyan-600 text-on-accent border-cyan-500 shadow-lg shadow-cyan-900/20" : "bg-[var(--text-main)]/5 border-subtle-token text-muted-token hover:border-token"
                      )}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4 pt-6 border-t border-subtle-token">
              <div className="flex justify-between items-center mb-2">
                <label className="text-[10px] font-bold text-muted-token uppercase tracking-widest">{t('activeToolsSort')}</label>
                <span className="text-[9px] text-muted-token italic">{t('dragToReorder')}</span>
              </div>

              <Reorder.Group
                axis="y"
                values={enabledTools}
                onReorder={(newOrder) => {
                  setEnabledTools?.(newOrder);
                  localStorage.setItem(STORAGE_KEY_FLOAT_CONFIG, JSON.stringify(newOrder));
                }}
                className="space-y-2"
                style={{ touchAction: 'pan-y' }}
              >
                {Array.from(new Set<string>(enabledTools.filter((k: any) => Boolean(k && TOOLS_MAP[k])))).map((key: string, idx: number, arr: string[]) => (
                  <ToolReorderRow
                    key={`reorder-tool-${key}-${idx}`}
                    toolKey={key}
                    idx={idx}
                    total={arr.length}
                    toolsMap={TOOLS_MAP}
                    moveTool={moveTool || (() => {})}
                    t={t}
                  />
                ))}
              </Reorder.Group>

              <div className="grid grid-cols-4 gap-1.5 pt-2">
                {Object.keys(TOOLS_MAP).filter(Boolean).map((key, idx) => {
                  const tool = TOOLS_MAP[key];
                  const toolTitle = tool?.title || key;
                  return (
                    <button
                      id={`editor-tool-toggle-${key}`}
                      data-tool={key}
                      key={`tool-toggle-${key}-${idx}`}
                      type="button"
                      title={toolTitle}
                      aria-label={toolTitle}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => toggleTool?.(key)}
                      className={cn(
                        "text-[9px] py-1.5 px-2 rounded-lg border text-center transition-all font-medium truncate",
                        enabledTools.includes(key)
                          ? "bg-cyan-600/10 border-cyan-500/50 text-cyan-400"
                          : "surface-sidebar border-token text-muted-token hover:border-[var(--border-focus)]"
                      )}
                    >
                      {key}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </m.div>
      )}
    </AnimatePresence>
    </LazyMotion>
  );
};
