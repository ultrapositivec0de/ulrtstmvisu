import React, { Suspense, useEffect, useState } from 'react';
import { cn } from '../../lib/utils';
import type { ReaderProps } from '../Reader';

const LazyReader = React.lazy(() => import('../Reader'));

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

  return (
    <div className={cn("flex-1 overflow-hidden surface-sidebar flex flex-col", !isVisible && "hidden")}>
      {hasOpened && (
        <Suspense fallback={null}>
          <LazyReader {...readerProps} />
        </Suspense>
      )}
    </div>
  );
};
