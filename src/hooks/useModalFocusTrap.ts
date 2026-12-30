import { useEffect, RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
}

export function useModalFocusTrap(
  containerRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
): void {
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const container = containerRef.current;

    const focusRafId = window.requestAnimationFrame(() => {
      const targetContainer = containerRef.current;
      if (!targetContainer) return;
      if (targetContainer.contains(document.activeElement)) return;

      const isTouchOrMobile =
        window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 1024;
      if (isTouchOrMobile) {
        targetContainer.focus({ preventScroll: true });
        return;
      }

      const focusable = getFocusableElements(targetContainer);
      if (focusable.length > 0) {
        focusable[0].focus({ preventScroll: true });
      } else {
        targetContainer.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const targetContainer = containerRef.current;
      if (!targetContainer) return;

      const focusable = getFocusableElements(targetContainer);
      if (focusable.length === 0) {
        event.preventDefault();
        targetContainer.focus({ preventScroll: true });
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (!active || active === first || !targetContainer.contains(active)) {
          event.preventDefault();
          last.focus({ preventScroll: true });
        }
      } else if (!active || active === last || !targetContainer.contains(active)) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusRafId);
      document.removeEventListener('keydown', handleKeyDown);
      if (
        previouslyFocused &&
        previouslyFocused.isConnected &&
        previouslyFocused !== container &&
        typeof previouslyFocused.focus === 'function'
      ) {
        window.requestAnimationFrame(() => {
          try {
            previouslyFocused.focus({ preventScroll: true });
          } catch {
            // ignore focus restoration errors on detached/hidden triggers
          }
        });
      }
    };
  }, [containerRef, isOpen]);
}
