import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { preloadReaderTagCache } from '../../services/readerCacheDb';
import { useReaderProfileStore } from '../../store/readerProfileStore';
import { useWorkspaceContext } from '../../hooks/useWorkspaceContext';

const loadReaderChunk = () => import('../Reader');
const LazyReader = React.lazy(loadReaderChunk);

let idlePreloadScheduled = false;

export interface ReaderScreenProps {
  isVisible: boolean;
}

export const ReaderScreen: React.FC<ReaderScreenProps> = ({ isVisible }) => {
  const { themeAndStyles, services, auth } = useWorkspaceContext();
  const { editorFontSize, setEditorFontSize } = themeAndStyles;
  const { readerBlockchainActions, gallery, appPublishing } = services;

  const [hasOpened, setHasOpened] = useState(isVisible);

  const handleSelectAccount = useCallback(
    (user: string, type: 'KEYCHAIN' | 'VAULT') => {
      auth.switchIdentity(user, type);
      if (type === 'VAULT') {
        gallery.setImageUploadAccount(user);
      } else {
        gallery.setImageUploadAccount('');
      }
    },
    [auth, gallery],
  );

  useEffect(() => {
    if (isVisible && !hasOpened) {
      setHasOpened(true);
    }
  }, [isVisible, hasOpened]);

  useEffect(() => {
    if (import.meta.env.DEV || idlePreloadScheduled || typeof window === 'undefined') return;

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
    <div className={cn('flex-1 overflow-hidden surface-sidebar flex flex-col', !isVisible && 'hidden')}>
      {hasOpened && (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center bg-[var(--bg-main)] text-muted-token">
              <Loader2 size={24} className="animate-spin text-[var(--accent)]" />
            </div>
          }
        >
          <LazyReader
            editorFontSize={editorFontSize}
            setEditorFontSize={setEditorFontSize}
            onEditPost={appPublishing.handleEditPost}
            onVote={readerBlockchainActions.handleReaderVote}
            onComment={readerBlockchainActions.handleReaderComment}
            onDeleteComment={readerBlockchainActions.handleDeleteComment}
            onUploadImage={readerBlockchainActions.handleUploadImageForReader}
            onMuteUser={readerBlockchainActions.handleMuteUser}
            onFollowUser={readerBlockchainActions.handleFollowUser}
            onClaimRewards={readerBlockchainActions.handleClaimRewards}
            onSelectAccount={handleSelectAccount}
          />
        </Suspense>
      )}
    </div>
  );
};
