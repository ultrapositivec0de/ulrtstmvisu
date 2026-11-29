import React, { useEffect, useRef, useState } from 'react';
import { useAccessibilityStore } from '../../store/accessibilityStore';

export interface ReadingRulerOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
}

export const ReadingRulerOverlay: React.FC<ReadingRulerOverlayProps> = ({
  containerRef,
}) => {
  const enabled = useAccessibilityStore((s) => s.readingRulerEnabled);
  const rulerHeight = useAccessibilityStore((s) => s.readingRulerHeight);
  const [offsetY, setOffsetY] = useState<number>(160);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const container = containerRef.current;
    if (!container) return;

    const updateBandFromClientY = (clientY: number) => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const rect = container.getBoundingClientRect();
        const relativeY = clientY - rect.top - rulerHeight / 2;
        const maxTop = Math.max(0, rect.height - rulerHeight);
        setOffsetY(Math.max(0, Math.min(maxTop, relativeY)));
      });
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.clientY >= container.getBoundingClientRect().top) {
        updateBandFromClientY(e.clientY);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      if (touch.clientY >= container.getBoundingClientRect().top) {
        updateBandFromClientY(touch.clientY);
      }
    };

    const handleCaretTrack = () => {
      const active = document.activeElement as HTMLElement | null;
      if (active && active.id === 'main-editor' && active instanceof HTMLTextAreaElement) {
        const rect = active.getBoundingClientRect();
        const textBefore = active.value.slice(0, active.selectionStart || 0);
        const lineCount = textBefore.split('\n').length;
        const computed = window.getComputedStyle(active);
        const linePx = parseFloat(computed.lineHeight) || 26;
        const approxY = rect.top + lineCount * linePx - active.scrollTop;
        updateBandFromClientY(Math.max(rect.top + 8, Math.min(rect.bottom - 12, approxY)));
        return;
      }

      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const rects = range.getClientRects();
        const caretRect = rects[0] || range.getBoundingClientRect();
        if (caretRect && caretRect.height > 0) {
          updateBandFromClientY(caretRect.top + caretRect.height / 2);
        }
      }
    };

    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('keyup', handleCaretTrack, { passive: true });

    return () => {
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('keyup', handleCaretTrack);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [enabled, containerRef, rulerHeight]);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-[45]"
    >
      <div
        className="w-full will-change-transform border-y transition-opacity duration-150"
        style={{
          height: `${rulerHeight}px`,
          transform: `translate3d(0, ${offsetY}px, 0)`,
          backgroundColor: 'rgb(var(--accent-color) / 0.08)',
          borderColor: 'rgb(var(--accent-color) / 0.28)',
        }}
      />
    </div>
  );
};
