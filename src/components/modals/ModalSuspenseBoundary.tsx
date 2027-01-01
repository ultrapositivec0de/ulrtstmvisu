import React from 'react';
import { AlertTriangle, Loader2, RefreshCw, X } from 'lucide-react';
import { useEditorStore } from '../../store';
import { useModalStore } from '../../store/modalStore';
import { getTranslation } from '../../locales';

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

interface ModalErrorFallbackProps {
  isOffline: boolean;
  onRetry: () => void;
  onClose: () => void;
}

const ModalErrorFallback: React.FC<ModalErrorFallbackProps> = ({
  isOffline,
  onRetry,
  onClose,
}) => {
  const currentLang = useEditorStore((s) => s.currentLang);
  const t = (key: Parameters<typeof getTranslation>[1]) => getTranslation(currentLang, key);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="modal-load-error-title"
      className="fixed inset-x-0 top-0 h-[var(--vv-height,100dvh)] z-[var(--z-modal,500)] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overscroll-contain touch-none"
    >
      <div className="w-full max-w-sm p-5 rounded-[var(--modal-radius,1rem)] bg-[var(--modal-bg)] border border-[var(--modal-border)] shadow-[var(--modal-shadow)] text-[var(--text-main)] space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--accent)] shrink-0">
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h3 id="modal-load-error-title" className="text-sm font-bold leading-snug">
              {t('modalLoadErrorTitle')}
            </h3>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {isOffline ? t('modalLoadErrorOffline') : t('modalLoadErrorDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-card)] border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
          >
            {t('close')}
          </button>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-on-accent hover:opacity-90 transition-opacity cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            {t('retry')}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ModalErrorBoundaryState {
  hasError: boolean;
  retryToken: number;
}

export const ModalRetryContext = React.createContext<number>(0);

export function createRetryableLazy<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
): React.FC<React.ComponentProps<T>> {
  let cachedLazy: React.LazyExoticComponent<T> | null = null;
  let lastFailed = false;

  const trackedLoader = () =>
    loader().then(
      (mod) => {
        lastFailed = false;
        return mod;
      },
      (err) => {
        lastFailed = true;
        throw err;
      },
    );

  const getLazyComponent = (): React.LazyExoticComponent<T> => {
    if (!cachedLazy || lastFailed) {
      lastFailed = false;
      cachedLazy = React.lazy(trackedLoader);
    }
    return cachedLazy;
  };

  const RetryableLazyModal: React.FC<React.ComponentProps<T>> = (props) => {
    React.useContext(ModalRetryContext);
    return React.createElement(getLazyComponent() as React.ComponentType<any>, props);
  };

  return RetryableLazyModal;
}

class ModalErrorBoundary extends React.Component<
  { children: React.ReactNode; onClose?: () => void },
  ModalErrorBoundaryState
> {
  state: ModalErrorBoundaryState = { hasError: false, retryToken: 0 };

  static getDerivedStateFromError(): Partial<ModalErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('[ModalSuspenseBoundary] Failed to load modal chunk:', error);
  }

  handleRetry = () => {
    this.setState((prev) => ({ hasError: false, retryToken: prev.retryToken + 1 }));
  };

  handleClose = () => {
    this.setState({ hasError: false });
    if (this.props.onClose) {
      this.props.onClose();
    } else {
      useModalStore.getState().setActiveModal(null);
    }
  };

  render() {
    if (this.state.hasError) {
      const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      return (
        <ModalErrorFallback
          isOffline={isOffline}
          onRetry={this.handleRetry}
          onClose={this.handleClose}
        />
      );
    }

    return (
      <ModalRetryContext.Provider value={this.state.retryToken}>
        <React.Fragment key={this.state.retryToken}>{this.props.children}</React.Fragment>
      </ModalRetryContext.Provider>
    );
  }
}

export interface ModalSuspenseBoundaryProps {
  ariaLabel?: string;
  onClose?: () => void;
  children: React.ReactNode;
}

export const ModalSuspenseBoundary: React.FC<ModalSuspenseBoundaryProps> = ({
  ariaLabel,
  onClose,
  children,
}) => (
  <ModalErrorBoundary onClose={onClose}>
    <React.Suspense fallback={<ModalSuspenseFallback ariaLabel={ariaLabel} />}>
      {children}
    </React.Suspense>
  </ModalErrorBoundary>
);
