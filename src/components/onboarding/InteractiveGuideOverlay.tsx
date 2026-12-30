import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Compass, Play, Sparkles, X, ChevronDown, ChevronUp } from 'lucide-react';
import { useOnboardingStore } from '../../store/onboardingStore';
import { cn } from '../../lib/utils';
import { type TranslationKey } from '../../locales';
import { useTranslation } from '../../hooks/useTranslation';
import {
  findInspectableElement,
  resolveGuideItemForElement,
  type ResolvedGuideItem,
} from './onboardingGuideCatalog';

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface InteractiveGuideOverlayProps {
  isAccountPromptOpen: boolean;
  t?: (key: TranslationKey) => string;
}

export const InteractiveGuideOverlay: React.FC<InteractiveGuideOverlayProps> = ({
  isAccountPromptOpen,
  t: propT,
}) => {
  const { t: hookT } = useTranslation();
  const t = propT ?? hookT;
  const isInteractiveGuideEnabled = useOnboardingStore((s) => s.isInteractiveGuideEnabled);
  const setInteractiveGuideEnabled = useOnboardingStore((s) => s.setInteractiveGuideEnabled);
  const guideInteractionMode = useOnboardingStore((s) => s.guideInteractionMode);
  const setGuideInteractionMode = useOnboardingStore((s) => s.setGuideInteractionMode);
  const isTourActive = useOnboardingStore((s) => s.isTourActive);
  const startTour = useOnboardingStore((s) => s.startTour);

  const [activeItem, setActiveItem] = useState<ResolvedGuideItem | null>(null);
  const [highlightRect, setHighlightRect] = useState<HighlightRect | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const inspectedElementRef = useRef<HTMLElement | null>(null);
  const isReplayingRef = useRef(false);

  const isVisible = isInteractiveGuideEnabled && !isTourActive && !isAccountPromptOpen;

  const updateHighlightRect = useCallback(() => {
    const el = inspectedElementRef.current;
    if (!el || !el.isConnected) {
      setHighlightRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) {
      setHighlightRect(null);
      return;
    }
    setHighlightRect({
      top: Math.max(2, r.top - 3),
      left: Math.max(2, r.left - 3),
      width: Math.min(window.innerWidth - 4, r.width + 6),
      height: Math.min(window.innerHeight - 4, r.height + 6),
    });
  }, []);

  useEffect(() => {
    if (!isVisible) {
      inspectedElementRef.current = null;
      setHighlightRect(null);
      setActiveItem(null);
      return;
    }

    const handleClickCapture = (e: MouseEvent) => {
      if (isReplayingRef.current) return;
      const target = findInspectableElement(e.target);
      if (!target) return;

      const resolved = resolveGuideItemForElement(target, t);
      inspectedElementRef.current = target;
      setActiveItem(resolved);
      setIsCollapsed(false);
      updateHighlightRect();

      if (guideInteractionMode === 'inspect') {
        e.preventDefault();
        e.stopPropagation();
        if (typeof (e as any).stopImmediatePropagation === 'function') {
          (e as any).stopImmediatePropagation();
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && inspectedElementRef.current) {
        inspectedElementRef.current = null;
        setHighlightRect(null);
      }
    };

    const handleViewportChange = () => {
      updateHighlightRect();
    };

    document.addEventListener('click', handleClickCapture, true);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleViewportChange, { passive: true });
    window.addEventListener('scroll', handleViewportChange, { passive: true, capture: true });

    return () => {
      document.removeEventListener('click', handleClickCapture, true);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, { capture: true } as any);
    };
  }, [isVisible, guideInteractionMode, t, updateHighlightRect]);

  const handleExecuteInspected = useCallback(() => {
    const el = inspectedElementRef.current;
    if (!el || !el.isConnected) return;

    isReplayingRef.current = true;
    try {
      if (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        el instanceof HTMLSelectElement ||
        el.isContentEditable
      ) {
        el.focus();
      }
      el.click();
    } finally {
      setTimeout(() => {
        isReplayingRef.current = false;
        updateHighlightRect();
      }, 60);
    }
  }, [updateHighlightRect]);

  if (!isVisible) return null;

  const displayTitle = activeItem?.title || t('guideInitialTitle');
  const displayDesc = activeItem?.description || t('guideInitialDesc');
  const displayContext = activeItem?.context || t('guideBarLabel');

  return (
    <div className="fixed inset-0 z-[1150] pointer-events-none select-none">
      {/* Accent outline only around the last inspected control (no dark backdrop) */}
      {highlightRect && (
        <div
          className="fixed pointer-events-none rounded-xl border-2 border-[var(--accent)] shadow-[0_0_0_2px_rgba(6,182,212,0.28)] transition-all duration-150"
          style={{
            top: `${highlightRect.top}px`,
            left: `${highlightRect.left}px`,
            width: `${highlightRect.width}px`,
            height: `${highlightRect.height}px`,
          }}
        />
      )}

      {/* Floating Non-Blocking Real-Time Guide Card */}
      <div
        data-guide-ui="true"
        className={cn(
          'fixed pointer-events-auto select-text bg-[var(--modal-bg)]/95 backdrop-blur-md border border-[var(--modal-border)] rounded-2xl shadow-[var(--modal-shadow)] transition-all',
          'left-3 right-3 sm:left-auto sm:right-4 sm:w-[340px] max-w-[calc(100vw-1.5rem)] mx-auto sm:mx-0',
          'top-[calc(var(--header-height,3.5rem)+env(safe-area-inset-top,0px)+0.5rem)] lg:top-auto lg:bottom-5'
        )}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-1.5 min-w-0">
            <Compass size={14} className="text-[var(--accent)] shrink-0" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)] truncate">
              {displayContext}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                setGuideInteractionMode(guideInteractionMode === 'inspect' ? 'hybrid' : 'inspect')
              }
              className="px-2 py-0.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-card)] hover:border-[var(--accent)] text-[10px] font-bold text-[var(--text-main)] transition-colors cursor-pointer"
            >
              {guideInteractionMode === 'inspect' ? t('guideModeInspect') : t('guideModeHybrid')}
            </button>
            <button
              type="button"
              onClick={() => setIsCollapsed((v) => !v)}
              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
              aria-label={displayTitle}
            >
              {isCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
            </button>
            <button
              type="button"
              onClick={() => setInteractiveGuideEnabled(false)}
              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
              title={t('guideTurnOffBtn')}
              aria-label={t('guideTurnOffBtn')}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Body */}
        {!isCollapsed && (
          <div className="p-3 space-y-2.5">
            <div className="space-y-1">
              <h4 className="text-xs sm:text-sm font-bold text-[var(--text-main)] leading-snug">
                {displayTitle}
              </h4>
              <p className="text-[11px] sm:text-xs text-[var(--text-muted)] leading-relaxed">
                {displayDesc}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]/70">
              <div className="flex items-center gap-1.5">
                {activeItem && guideInteractionMode === 'inspect' && (
                  <button
                    type="button"
                    onClick={handleExecuteInspected}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[rgb(var(--accent-color))] hover:opacity-90 text-[var(--text-on-accent)] transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <Play size={11} />
                    {t('guideExecuteBtn')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    inspectedElementRef.current = null;
                    setHighlightRect(null);
                    startTour();
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-[var(--border-color)] bg-[var(--bg-card)] hover:border-[var(--accent)] text-[var(--text-main)] transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles size={11} className="text-[var(--accent)]" />
                  {t('onboardingRestartTourBtn')}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setInteractiveGuideEnabled(false)}
                className="text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
              >
                {t('guideTurnOffBtn')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
