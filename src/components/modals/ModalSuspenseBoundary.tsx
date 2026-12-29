import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ModalSuspenseFallbackProps {
  ariaLabel?: string;
}

export const ModalSuspenseFallback: React.FC<ModalSuspenseFallbackProps> = ({ ariaLabel }) => (
  <div
    role="status"
    aria-live="polite"
    aria-label={ariaLabel}
    className="fixed inset-x-0 top-0 h-[var(--vv-height,100dvh)] z-[var(--z-modal,500)] flex items-center justify-center p-4 pointer-events-none overscroll-contain touch-none"
  >
    <div
      className="flex items-center justify-center p-3.5 rounded-[var(--modal-radius,1rem)] bg-[var(--modal-bg)] border border-[var(--modal-border)] shadow-[var(--modal-shadow)]"
    >
      <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)]" aria-hidden="true" />
      {ariaLabel && <span className="sr-only">{ariaLabel}</span>}
    </div>
  </div>
);

export interface ModalSuspenseBoundaryProps {
  ariaLabel?: string;
  children: React.ReactNode;
}

export const ModalSuspenseBoundary: React.FC<ModalSuspenseBoundaryProps> = ({
  ariaLabel,
  children,
}) => (
  <React.Suspense fallback={<ModalSuspenseFallback ariaLabel={ariaLabel} />}>
    {children}
  </React.Suspense>
);
