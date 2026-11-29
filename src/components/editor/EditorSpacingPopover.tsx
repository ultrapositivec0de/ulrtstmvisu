import React from 'react';
import { Sparkles, MoveVertical, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

interface EditorSpacingPopoverProps {
  isSpacingMenuOpen: boolean;
  setIsSpacingMenuOpen: (val: boolean) => void;
  isLivePreviewEnabled: boolean;
  beautifyEnabled: boolean;
  setBeautifyEnabled: (val: boolean) => void;
  wysiwygSpacing: number;
  setWysiwygSpacing: (val: number) => void;
  editorFontSize: number;
  setEditorFontSize: (val: number) => void;
  toolbarIconSize: number;
  setToolbarIconSize: (val: number) => void;
  t: (key: any) => string;
}

export const EditorSpacingPopover: React.FC<EditorSpacingPopoverProps> = ({
  isSpacingMenuOpen,
  setIsSpacingMenuOpen,
  isLivePreviewEnabled,
  beautifyEnabled,
  setBeautifyEnabled,
  wysiwygSpacing,
  setWysiwygSpacing,
  editorFontSize,
  setEditorFontSize,
  toolbarIconSize,
  setToolbarIconSize,
  t
}) => {
  return (
    <div className="relative">
      <button
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          const nextOpen = !isSpacingMenuOpen;
          if (nextOpen && typeof document !== 'undefined') {
            const activeEl = document.activeElement as HTMLElement | null;
            if (activeEl && (activeEl.id === 'main-editor' || activeEl.classList.contains('wysiwyg-editor') || activeEl.isContentEditable)) {
              activeEl.blur();
            }
          }
          setIsSpacingMenuOpen(nextOpen);
        }}
        className={cn(
          "p-1.5 rounded-lg border transition-all flex items-center gap-1.5 text-[10px] sm:text-xs font-bold relative",
          isSpacingMenuOpen
            ? "bg-cyan-600 text-on-accent border-cyan-500 shadow-none"
            : "bg-[var(--bg-main)]/40 border-subtle-token text-muted-token hover:text-primary hover:bg-[var(--bg-card)]/60"
        )}
        title={t('spacingSettingsTitle')}
      >
        <MoveVertical size={12} />
        <span className={cn(isLivePreviewEnabled ? "hidden xl:inline" : "hidden xs:inline")}>
          {t('spacing')}
        </span>
      </button>

      <AnimatePresence>
        {isSpacingMenuOpen && (
          <React.Fragment key="spacing-menu-wrapper">
            <div
              key="spacing-backdrop"
              className="fixed inset-0 z-40 cursor-default"
              onClick={() => setIsSpacingMenuOpen(false)}
            />
            <motion.div
              key="spacing-popover-content"
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="fixed left-2 right-2 top-[calc(var(--header-height,3.5rem)+4.75rem+env(safe-area-inset-top,0px))] mx-auto w-auto max-w-[calc(100vw-1rem)] sm:mx-0 sm:left-auto sm:right-0 sm:absolute sm:top-full sm:mt-2 sm:w-64 rounded-xl border p-4 shadow-xl z-50 flex flex-col gap-4 select-none modal-surface text-primary"
            >
              <div className="flex items-center justify-between border-b border-subtle-token pb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted-token">
                  {t('layoutOptions')}
                </span>
                <button
                  onClick={() => setIsSpacingMenuOpen(false)}
                  className="text-muted-token hover:text-red-400 transition-colors p-0.5"
                >
                  <X size={12} />
                </button>
              </div>

              {/* Beautification Toggle inside Spacing popover */}
              <div className="flex items-center justify-between border-b border-subtle-token pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles size={14} className="text-cyan-400" />
                  <div>
                    <span className="text-[10px] font-bold text-secondary uppercase tracking-wider block">
                      {t('beautify')}
                    </span>
                    <span className="text-[9px] text-muted-token font-medium block">
                      {t('enhancedStyling')}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    const next = !beautifyEnabled;
                    setBeautifyEnabled(next);
                    localStorage.setItem('steem_beautify', String(next));
                  }}
                  className={cn(
                    "w-9 h-5 rounded-full transition-all duration-300 relative border shrink-0",
                    beautifyEnabled
                      ? "bg-cyan-600 border-cyan-500"
                      : "surface-card border-token"
                  )}
                >
                  <div className={cn(
                    "absolute top-0.5 w-3.5 h-3.5 rounded-full bg-[var(--switch-thumb)] shadow transition-all duration-300",
                    beautifyEnabled ? "left-[18px]" : "left-0.5"
                  )} />
                </button>
              </div>

              {/* Spacing preset & slider */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold text-muted-token uppercase tracking-wider">
                    {t('paragraphSpacing')}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-cyan-400 bg-[rgb(var(--accent-color)/0.12)] border border-[rgb(var(--accent-color)/0.3)] px-1.5 py-0.5 rounded">
                    {wysiwygSpacing}px
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg border border-subtle-token bg-[var(--bg-main)]/40">
                  {[
                    { id: 6, label: t('spacingCompact') },
                    { id: 14, label: t('spacingBalanced') },
                    { id: 20, label: t('spacingNormal') },
                    { id: 28, label: t('spacingSpacious') }
                  ].map(p => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setWysiwygSpacing(p.id);
                        localStorage.setItem('steem_wysiwyg_spacing', String(p.id));
                      }}
                      className={cn(
                        "py-1 px-0.5 rounded text-[9px] font-bold transition-all text-center truncate",
                        wysiwygSpacing === p.id
                          ? "bg-cyan-600 text-on-accent shadow-sm"
                          : "text-muted-token hover:text-primary hover:bg-[var(--bg-card)]/40"
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[9px] text-muted-token font-mono">0px</span>
                  <input
                    type="range"
                    min="0"
                    max="40"
                    value={wysiwygSpacing}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setWysiwygSpacing(val);
                      localStorage.setItem('steem_wysiwyg_spacing', String(val));
                    }}
                    className="flex-1 accent-cyan-500 bg-[var(--bg-card)] h-1 rounded-lg appearance-none cursor-pointer"
                  />
                  <span className="text-[9px] text-muted-token font-mono">40px</span>
                </div>
              </div>

              {/* Editor font size preset & slider */}
              <div className="space-y-2 border-t border-subtle-token pt-3">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold text-muted-token uppercase tracking-wider">
                    {t('fontSize')}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-cyan-400 bg-[rgb(var(--accent-color)/0.12)] border border-[rgb(var(--accent-color)/0.3)] px-1.5 py-0.5 rounded">
                    {editorFontSize}px
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg border border-subtle-token bg-[var(--bg-main)]/40">
                  {[
                    { id: 14, label: t('fontSmall') },
                    { id: 16, label: t('fontNormal') },
                    { id: 18, label: t('fontLarge') },
                    { id: 22, label: t('fontMax') }
                  ].map(p => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setEditorFontSize(p.id);
                        localStorage.setItem('steem_editor_font_size', String(p.id));
                      }}
                      className={cn(
                        "py-1 px-0.5 rounded text-[9px] font-bold transition-all text-center truncate",
                        editorFontSize === p.id
                          ? "bg-cyan-600 text-on-accent shadow-sm"
                          : "text-muted-token hover:text-primary hover:bg-[var(--bg-card)]/40"
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[9px] text-muted-token font-mono">12px</span>
                  <input
                    type="range"
                    min="12"
                    max="32"
                    value={editorFontSize}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setEditorFontSize(val);
                      localStorage.setItem('steem_editor_font_size', String(val));
                    }}
                    className="flex-1 accent-cyan-500 bg-[var(--bg-card)] h-1 rounded-lg appearance-none cursor-pointer"
                  />
                  <span className="text-[9px] text-muted-token font-mono">32px</span>
                </div>
              </div>

              {/* Toolbar icon size preset & slider */}
              <div className="space-y-2 border-t border-subtle-token pt-3">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold text-muted-token uppercase tracking-wider">
                    {t('iconSize')}
                  </span>
                  <span className="text-[10px] font-mono font-bold text-cyan-400 bg-[rgb(var(--accent-color)/0.12)] border border-[rgb(var(--accent-color)/0.3)] px-1.5 py-0.5 rounded">
                    {toolbarIconSize}px
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] text-muted-token font-mono">12px</span>
                  <input
                    type="range"
                    min="12"
                    max="32"
                    value={toolbarIconSize}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      setToolbarIconSize(val);
                      localStorage.setItem('steem_toolbar_icon_size', String(val));
                    }}
                    className="flex-1 accent-cyan-500 bg-[var(--bg-card)] h-1 rounded-lg appearance-none cursor-pointer"
                  />
                  <span className="text-[9px] text-muted-token font-mono">32px</span>
                </div>
              </div>
            </motion.div>
          </React.Fragment>
        )}
      </AnimatePresence>
    </div>
  );
};
