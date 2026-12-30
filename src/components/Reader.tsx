import React from 'react';
import { cn } from '../lib/utils';
import { SteemPost } from '../types';
import { ReaderMobileBottomBar } from './reader/ReaderMobileBottomBar';
import { ReaderTopHeader } from './reader/ReaderTopHeader';
import { ReaderInboxDrawer } from './reader/ReaderInboxDrawer';
import { ReaderQuoteTooltip } from './reader/ReaderQuoteTooltip';
import { ReaderQuickPanel } from './reader/ReaderQuickPanel';
import { ReaderSettingsView } from './reader/ReaderSettingsView';
import { ReaderFeedView } from './reader/ReaderFeedView';
import { ReaderCurationView } from './reader/ReaderCurationView';
import { ReaderProfileView } from './reader/profile/ReaderProfileView';
import { useReaderOrchestration } from '../hooks/reader/useReaderOrchestration';
import { ReaderActionsProvider } from '../context/ReaderActionsContext';
import { useReaderStore } from '../store/readerStore';

export interface ReaderProps {
  editorFontSize?: number;
  setEditorFontSize?: (size: number | ((prev: number) => number)) => void;
  onEditPost: (post: SteemPost) => void;
  onComment: (
    parentAuthor: string,
    parentPermlink: string,
    body: string,
    editPermlink?: string,
  ) => Promise<void>;
  onVote: (author: string, permlink: string, weight: number) => Promise<void>;
  onUploadImage?: (file: File) => Promise<string>;
  onDeleteComment?: (author: string, permlink: string) => Promise<void>;
  onMuteUser?: (author: string, mute?: boolean) => Promise<void>;
  onFollowUser?: (author: string, follow?: boolean) => Promise<void>;
  onClaimRewards?: (rewardSteem: string, rewardSbd: string, rewardVests: string) => Promise<void>;
  onSelectAccount?: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
}

export default function Reader({
  editorFontSize,
  setEditorFontSize,
  onEditPost,
  onComment,
  onVote,
  onDeleteComment,
  onUploadImage,
  onMuteUser,
  onFollowUser,
  onClaimRewards,
  onSelectAccount,
}: ReaderProps) {
  const orchestration = useReaderOrchestration({
    editorFontSize,
    setEditorFontSize,
    onEditPost,
    onComment,
    onVote,
    onUploadImage,
    onDeleteComment,
    onMuteUser,
    onFollowUser,
    onClaimRewards,
    onSelectAccount,
  });

  const showInbox = useReaderStore((s) => s.showInbox);
  const viewMode = useReaderStore((s) => s.viewMode);

  return (
    <ReaderActionsProvider value={orchestration}>
      <div className="flex flex-col h-full bg-[var(--bg-main)] text-[var(--text-main)] overflow-hidden font-sans">
        <ReaderTopHeader />
        <ReaderInboxDrawer />

        <div
          ref={orchestration.mainScrollRef}
          className={cn(
            'flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar transition-all duration-300',
            showInbox && 'md:mr-[448px]',
          )}
          style={{
            paddingBottom: 'calc(var(--app-bottom-total, 4rem) + 1.5rem)',
          }}
        >
          <div className="max-w-6xl mx-auto w-full space-y-4">
            {viewMode === 'feed' ? (
              <ReaderFeedView />
            ) : viewMode === 'curation' ? (
              <ReaderCurationView />
            ) : viewMode === 'profile' ? (
              <ReaderProfileView />
            ) : viewMode === 'settings' ? (
              <ReaderSettingsView />
            ) : null}
          </div>
        </div>

        <ReaderQuoteTooltip />
        <ReaderQuickPanel />
        <ReaderMobileBottomBar />
      </div>
    </ReaderActionsProvider>
  );
}
