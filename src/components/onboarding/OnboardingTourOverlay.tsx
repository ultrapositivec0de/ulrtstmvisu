import React, { useEffect, useState, useCallback } from 'react';
import { ArrowLeft, ArrowRight, Sparkles, X } from 'lucide-react';
import { useOnboardingStore } from '../../store/onboardingStore';
import { useAppUIStore } from '../../store/appUIStore';
import { useModalStore } from '../../store/modalStore';
import { cn } from '../../lib/utils';
import { type TranslationKey } from '../../locales';
import { useTranslation } from '../../hooks/useTranslation';

interface TourStepConfig {
  id: string;
  targetTourId: string;
  titleKey: TranslationKey;
  descKey: TranslationKey;
  requireEditorView?: boolean;
}

const ONBOARDING_TOUR_STEPS: TourStepConfig[] = [
  {
    id: 'modes',
    targetTourId: 'editor-modes',
    titleKey: 'tourStepModesTitle',
    descKey: 'tourStepModesDesc',
    requireEditorView: true,
  },
  {
    id: 'toolbar',
    targetTourId: 'format-toolbar',
    titleKey: 'tourStepToolbarTitle',
    descKey: 'tourStepToolbarDesc',
    requireEditorView: true,
  },
  {
    id: 'media',
    targetTourId: 'drafts-media',
    titleKey: 'tourStepMediaTitle',
    descKey: 'tourStepMediaDesc',
    requireEditorView: true,
  },
  {
    id: 'publish',
    targetTourId: 'publish-preflight',
    titleKey: 'tourStepPublishTitle',
    descKey: 'tourStepPublishDesc',
    requireEditorView: true,
  },
  {
    id: 'reader',
    targetTourId: 'reader-profile',
    titleKey: 'tourStepReaderTitle',
    descKey: 'tourStepReaderDesc',
  },
  {
    id: 'settings',
    targetTourId: 'settings-themes',
    titleKey: 'tourStepSettingsTitle',
    descKey: 'tourStepSettingsDesc',
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleTourElement(tourId: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const candidates = Array.from(document.querySelectorAll(`[data-tour="${tourId}"]`)) as HTMLElement[];
  for (const el of candidates) {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width > 4 && rect.height > 4) {
      return el;
    }
  }
  return null;
}

export interface OnboardingTourOverlayProps {
  t?: (key: TranslationKey) => string;
}

export const OnboardingTourOverlay: React.FC<OnboardingTourOverlayProps> = ({ t: propT }) => {
  const { t: hookT } = useTranslation();
  const t = propT ?? hookT;
  const isTourActive = useOnboardingStore((s) => s.isTourActive);
  const currentStepIndex = useOnboardingStore((s) => s.currentStepIndex);
  const nextStep = useOnboardingStore((s) => s.nextStep);
  const prevStep = useOnboardingStore((s) => s.prevStep);
  const skipTour = useOnboardingStore((s) => s.skipTour);

  const activeModal = useModalStore((s) => s.activeModal);
  const activeView = useAppUIStore((s) => s.activeView);
  const setActiveView = useAppUIStore((s) => s.setActiveView);

  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  });

  const currentStep = ONBOARDING_TOUR_STEPS[currentStepIndex] || ONBOARDING_TOUR_STEPS[0];

  const measureTarget = useCallback(() => {
    if (!isTourActive || !currentStep) return;
    setViewport({
      w: window.innerWidth,
      h: window.innerHeight,
    });
    const el = findVisibleTourElement(currentStep.targetTourId);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    const pad = 6;
    const top = Math.max(4, r.top - pad);
    const left = Math.max(4, r.left - pad);
    const width = Math.min(window.innerWidth - left - 4, r.width + pad * 2);
    const height = Math.min(window.innerHeight - top - 4, r.height + pad * 2);
    setTargetRect({ top, left, width, height });
  }, [isTourActive, currentStep]);

  useEffect(() => {
    if (!isTourActive) return;

    if (currentStep?.requireEditorView && activeView !== 'editor') {
      setActiveView('editor');
    }

    const rafId = requestAnimationFrame(() => measureTarget());
    const settleTimer = setTimeout(measureTarget, 120);

    const handleResizeOrScroll = () => {
      measureTarget();
    };
    window.addEventListener('resize', handleResizeOrScroll, { passive: true });
    window.addEventListener('scroll', handleResizeOrScroll, { passive: true, capture: true });

    let resizeObserver: ResizeObserver | null = null;
    const el = findVisibleTourElement(currentStep.targetTourId);
    if (el && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResizeOrScroll);
      resizeObserver.observe(el);
    }

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(settleTimer);
      window.removeEventListener('resize', handleResizeOrScroll);
      window.removeEventListener('scroll', handleResizeOrScroll, { capture: true } as any);
      resizeObserver?.disconnect();
    };
  }, [isTourActive, currentStepIndex, currentStep, activeView, setActiveView, measureTarget]);

  // Keyboard navigation (Escape, ArrowRight, ArrowLeft)
  useEffect(() => {
    if (!isTourActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        skipTour();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextStep(ONBOARDING_TOUR_STEPS.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevStep();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTourActive, skipTour, nextStep, prevStep]);

  if (!isTourActive || activeModal) return null;

  const totalSteps = ONBOARDING_TOUR_STEPS.length;
  const isLast = currentStepIndex >= totalSteps - 1;
  const cardWidth = Math.min(360, viewport.w - 24);
  const estimatedCardHeight = 225;

  let cardTop: number;
  let cardLeft: number;

  if (targetRect) {
    const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    if (spaceBelow >= estimatedCardHeight + 16) {
      cardTop = targetRect.top + targetRect.height + 12;
    } else if (spaceAbove >= estimatedCardHeight + 16) {
      cardTop = targetRect.top - estimatedCardHeight - 12;
    } else {
      cardTop = Math.max(12, Math.min(viewport.h - estimatedCardHeight - 12, viewport.h * 0.5 - estimatedCardHeight / 2));
    }
    cardLeft = Math.max(12, Math.min(viewport.w - cardWidth - 12, targetRect.left + targetRect.width / 2 - cardWidth / 2));
  } else {
    cardTop = Math.max(12, (viewport.h - estimatedCardHeight) / 2);
    cardLeft = Math.max(12, (viewport.w - cardWidth) / 2);
  }

  return (
    <div
      className="fixed inset-0 z-[320] pointer-events-auto overscroll-contain touch-none select-none"
      role="dialog"
      aria-modal="true"
      aria-label={t('tourDialogAriaLabel')}
    >
      {/* Subtle non-obscuring spotlight cutout around target */}
      {targetRect ? (
        <>
          <div
            className="fixed inset-x-0 top-0 bg-black/25"
            style={{ height: `${targetRect.top}px` }}
            onClick={skipTour}
          />
          <div
            className="fixed left-0 bg-black/25"
            style={{ top: `${targetRect.top}px`, width: `${targetRect.left}px`, height: `${targetRect.height}px` }}
            onClick={skipTour}
          />
          <div
            className="fixed right-0 bg-black/25"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left + targetRect.width}px`,
              height: `${targetRect.height}px`,
            }}
            onClick={skipTour}
          />
          <div
            className="fixed inset-x-0 bottom-0 bg-black/25"
            style={{ top: `${targetRect.top + targetRect.height}px` }}
            onClick={skipTour}
          />
          {/* Spotlight focus border */}
          <div
            className="fixed pointer-events-none rounded-xl border-2 border-[var(--accent)] shadow-[0_0_0_2px_rgba(6,182,212,0.28)] transition-all duration-200"
            style={{
              top: `${targetRect.top}px`,
              left: `${targetRect.left}px`,
              width: `${targetRect.width}px`,
              height: `${targetRect.height}px`,
            }}
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-black/25" onClick={skipTour} />
      )}

      {/* Adaptive Tour Card */}
      <div
        className="fixed bg-[var(--modal-bg)] border border-[var(--modal-border)] rounded-2xl shadow-2xl p-4 space-y-3 transition-all duration-200"
        style={{
          top: `${cardTop}px`,
          left: `${cardLeft}px`,
          width: `${cardWidth}px`,
          maxWidth: 'calc(100vw - 1.5rem)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-lg bg-[rgb(var(--accent-color)/0.14)] text-[var(--accent)] shrink-0">
              <Sparkles size={15} />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)] block">
                {currentStepIndex + 1} / {totalSteps}
              </span>
              <h3 className="text-sm font-bold text-[var(--text-main)] leading-snug">
                {t(currentStep.titleKey)}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={skipTour}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer shrink-0"
            aria-label={t('tourSkipBtn')}
            title={t('tourSkipBtn')}
          >
            <X size={15} />
          </button>
        </div>

        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          {t(currentStep.descKey)}
        </p>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]">
          <button
            type="button"
            onClick={skipTour}
            className="text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
          >
            {t('tourSkipBtn')}
          </button>

          <div className="flex items-center gap-1.5">
            {currentStepIndex > 0 && (
              <button
                type="button"
                onClick={prevStep}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-main)] hover:bg-[var(--bg-main)] transition-colors flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft size={13} />
                {t('tourPrevBtn')}
              </button>
            )}
            <button
              type="button"
              onClick={() => nextStep(totalSteps)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-on-accent transition-colors flex items-center gap-1 cursor-pointer'
              )}
            >
              {isLast ? t('tourFinishBtn') : t('tourNextBtn')}
              {!isLast && <ArrowRight size={13} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
