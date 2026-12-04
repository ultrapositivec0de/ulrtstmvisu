import React, { Suspense, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { preloadReaderTagCache } from '../../services/readerCacheDb';
import { useReaderProfileStore } from '../../store/readerProfileStore';
import type { ReaderProps } from '../Reader';

const loadReaderChunk = () => import('../Reader');
const LazyReader = React.lazy(loadReaderChunk);

let idlePreloadScheduled = false;

export interface ReaderScreenProps extends ReaderProps {
  isVisible: boolean;
}

export const ReaderScreen: React.FC<ReaderScreenProps> = ({ isVisible, ...readerProps }) => {
  const [hasOpened, setHasOpened] = useState(isVisible);

  useEffect(() => {
    if (isVisible && !hasOpened) {
      setHasOpened(true);
    }
  }, [isVisible, hasOpened]);

  useEffect(() => {
    if (idlePreloadScheduled || typeof window === 'undefined') return;

    const runPreload = () => {
      if (idlePreloadScheduled) return;
      idlePreloadScheduled = true;
      void loadReaderChunk();
      void preloadReaderTagCache();
      void useReaderProfileStore.getState().hydrateFromDb();
    };

    const ric = (window as any).requestIdleCallback as
      | ((cb: () => void, opts?: { timeout: number }) => number)
      | undefined;

    if (typeof ric === 'function') {
      const handle = ric(runPreload, { timeout: 1800 });
      return () => {
        const cancelRic = (window as any).cancelIdleCallback as ((id: number) => void) | undefined;
        if (typeof cancelRic === 'function') {
          cancelRic(handle);
        }
      };
    }

    const timer = window.setTimeout(runPreload, 700);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className={cn("flex-1 overflow-hidden surface-sidebar flex flex-col", !isVisible && "hidden")}>
      {hasOpened && (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center bg-[var(--bg-main)] text-muted-token">
              <Loader2 size={24} className="animate-spin text-[var(--accent)]" />
            </div>
          }
        >
          <LazyReader {...readerProps} />
        </Suspense>
      )}
    </div>
  );
};
