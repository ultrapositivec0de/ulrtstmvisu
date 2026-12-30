import React, { useEffect, useId, useRef } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useEditorStore } from '../../store';
import { useDeviceStore } from '../../store/deviceStore';
import { getTranslation, TranslationKey } from '../../locales';
import { useModalFocusTrap } from '../../hooks/useModalFocusTrap';

export type ModalSize = 'pin' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'fit';
export type ModalPriority = 'standard' | 'critical';

export interface BaseModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: ModalSize;
  priority?: ModalPriority;
  className?: string;
  bodyClassName?: string;
  hideHeader?: boolean;
  closeOnBackdropClick?: boolean;
  closeOnEscape?: boolean;
  ariaLabel?: string;
  backdropClassName?: string;
  modalKey?: string;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  pin: 'max-w-[260px]',
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  fit: 'max-w-fit',
};

export const BaseModal: React.FC<BaseModalProps> = ({
  isOpen = true,
  onClose,
  title,
  subtitle,
  icon: Icon,
  headerRight,
  children,
  footer,
  size = 'md',
  priority = 'standard',
  className,
  bodyClassName,
  hideHeader = false,
  closeOnBackdropClick = true,
  closeOnEscape = true,
  ariaLabel,
  backdropClassName,
  modalKey,
}) => {
  const currentLang = useEditorStore(s => s.currentLang);
  const isKeyboardOpen = useDeviceStore(s => s.isKeyboardOpen);
  const viewportHeight = useDeviceStore(s => s.viewportHeight);
  const offsetTop = useDeviceStore(s => s.offsetTop);
  const t = (key: TranslationKey) => getTranslation(currentLang, key);
  const titleId = useId();
  const modalCardRef = useRef<HTMLDivElement | null>(null);

  useModalFocusTrap(modalCardRef, isOpen);

  // Close on Escape key press (decoupled from backdrop clicks)
  useEffect(() => {
    if (!isOpen || !onClose || !closeOnEscape) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, closeOnEscape]);

  // Lock and reset window scroll to prevent viewport/header shifting on virtual keyboard focus or drag
  useEffect(() => {
    if (!isOpen) return;

    const resetWindowScroll = () => {
      if (window.scrollY !== 0 || window.scrollX !== 0) {
        window.scrollTo(0, 0);
      }
    };

    // Defer editable blur and scroll reset to next animation frame to avoid synchronous reflow in the opening frame
    let blurRafId: number | null = null;
    if (typeof document !== 'undefined') {
      const isTouchOrMobile =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 1024);
      const activeEl = document.activeElement as HTMLElement | null;
      const isEditableEditor =
        Boolean(activeEl) &&
        (activeEl?.id === 'main-editor' ||
          activeEl?.classList.contains('wysiwyg-editor') ||
          Boolean(activeEl?.isContentEditable));

      if (activeEl && (isEditableEditor || isTouchOrMobile)) {
        blurRafId = window.requestAnimationFrame(() => {
          if (isEditableEditor && document.activeElement === activeEl) {
            activeEl.blur();
          }
          resetWindowScroll();
        });
      } else {
        resetWindowScroll();
      }
    }

    window.addEventListener('scroll', resetWindowScroll, { passive: true });
    window.addEventListener('focusin', resetWindowScroll, { passive: true });

    return () => {
      if (blurRafId !== null) {
        window.cancelAnimationFrame(blurRafId);
      }
      window.removeEventListener('scroll', resetWindowScroll);
      window.removeEventListener('focusin', resetWindowScroll);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isCritical = priority === 'critical';
  const zIndexClass = isCritical ? 'z-[var(--z-modal-critical,1000)]' : 'z-[var(--z-modal,500)]';
  const isCompactKeyboard = isKeyboardOpen && viewportHeight > 0 && viewportHeight < 520;

  return (
    <div
      key={modalKey}
      className={cn(
        'fixed inset-x-0 flex items-center justify-center overscroll-contain select-none',
        isCompactKeyboard ? 'p-2' : 'p-3 sm:p-4',
        zIndexClass
      )}
      style={{
        touchAction: 'none',
        top: `${offsetTop || 0}px`,
        height: 'var(--vv-height, 100dvh)',
      }}
    >
      {/* Universal Backdrop: Transparent overlay to keep application workspace fully visible as a pure window */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, pointerEvents: 'none' }}
        transition={{ duration: 0.08 }}
        onClick={closeOnBackdropClick ? onClose : undefined}
        className={cn(
          'fixed inset-0 transition-opacity bg-transparent select-none',
          backdropClassName
        )}
      />

      {/* Universal Modal Card: Pure floating window above the workspace */}
      <motion.div
        ref={modalCardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title && !hideHeader ? titleId : undefined}
        aria-label={!title || hideHeader ? (ariaLabel || t('closeModalAria')) : undefined}
        tabIndex={-1}
        initial={{ scale: 0.985, opacity: 0, y: 4 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.985, opacity: 0, y: 4, transition: { duration: 0.08, ease: 'easeIn' } }}
        transition={{ duration: 0.09, ease: 'easeOut' }}
        className={cn(
          'relative w-full bg-[var(--modal-bg)] rounded-2xl sm:rounded-3xl overflow-hidden flex flex-col text-[var(--text-main)] select-text focus:outline-none',
          isCompactKeyboard
            ? 'max-h-[calc(var(--vv-height,100dvh)-0.75rem)]'
            : 'max-h-[calc(var(--vv-height,100dvh)-1.5rem)] sm:max-h-[90vh]',
          'border border-[var(--modal-border)] shadow-[var(--modal-shadow)]',
          'overscroll-contain',
          SIZE_CLASSES[size],
          className
        )}
        style={{ touchAction: 'pan-y' }}
      >
        {/* Optional Universal Header */}
        {!hideHeader && (title || onClose) && (
          <div 
            className={cn(
              'flex items-center justify-between border-b border-[var(--modal-border)] bg-[var(--modal-bg)] shrink-0 select-none',
              isCompactKeyboard ? 'px-4 py-2.5' : 'px-5 py-4'
            )}
            style={{ touchAction: 'none' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {Icon && (
                <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                {title && (
                  <h3 id={titleId} className="text-base font-semibold text-[var(--text-main)] truncate">
                    {title}
                  </h3>
                )}
                {subtitle && (
                  <p className="text-xs text-[var(--text-muted)] truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {headerRight}
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--border-color)] rounded-xl transition-colors"
                  aria-label={t('closeModalAria')}
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div
          className={cn(
            'flex-1 overflow-y-auto custom-scrollbar',
            bodyClassName
          )}
        >
          {children}
        </div>

        {/* Optional Modal Footer */}
        {footer && (
          <div className="shrink-0">
            {footer}
          </div>
        )}
      </motion.div>
    </div>
  );
};
