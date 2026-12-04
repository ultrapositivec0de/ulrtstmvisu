import React from 'react';
import { cn } from '../lib/utils';
import { SteemPost, AuthType } from '../types';
import { type TranslationKey } from '../locales';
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

export interface ReaderProps {
  lang?: string;
  t?: (key: TranslationKey) => string;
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
  currentUser?: string | null;
  onUserUpdate?: (username: string) => void;
  onUploadImage?: (file: File) => Promise<string>;
  onDeleteComment?: (author: string, permlink: string) => Promise<void>;
  onMuteUser?: (author: string, mute?: boolean) => Promise<void>;
  onFollowUser?: (author: string, follow?: boolean) => Promise<void>;
  onClaimRewards?: (rewardSteem: string, rewardSbd: string, rewardVests: string) => Promise<void>;
  mutedUsers?: string[];
  targetReaderPost?: {
    author: string;
    permlink: string;
    commentAuthor?: string;
    commentPermlink?: string;
  } | null;
  rawInboxData?: SteemPost[];
  authType?: AuthType | 'VAULT';
  keychainAccounts?: string[];
  vaultAccounts?: string[];
  onSelectAccount?: (user: string, type: 'KEYCHAIN' | 'VAULT') => void;
  onAddKeychainAccount?: (user: string) => void;
  onOpenVaultManager?: () => void;
  selectedVaultUser?: string;
}

export default function Reader({
  lang,
  t: propT,
  editorFontSize,
  setEditorFontSize,
  onEditPost,
  onComment,
  onVote,
  currentUser,
  onUserUpdate,
  onDeleteComment,
  onUploadImage,
  onMuteUser,
  onFollowUser,
  onClaimRewards,
  mutedUsers = [],
  targetReaderPost,
  rawInboxData,
  authType,
  keychainAccounts = [],
  vaultAccounts = [],
  onSelectAccount,
  onAddKeychainAccount,
  onOpenVaultManager,
  selectedVaultUser,
}: ReaderProps) {
  const {
    mainScrollRef,
    t,
    config,
    setConfig,
    respondedReplies,
    viewMode,
    setViewMode,
    isReaderHeaderOpen,
    setIsReaderHeaderOpen,
    showQuickPanel,
    setShowQuickPanel,
    voteWeight,
    setVoteWeight,
    revealedImages,
    setRevealedImages,
    showMutedManager,
    setShowMutedManager,
    loadingMutedManager,
    setLoadingMutedManager,
    fetchedMutedUsers,
    setFetchedMutedUsers,
    showMobileBottomBar,
    isMobileLayout,
    mutedUsersRef,
    currentFontSize,
    handleDecreaseFontSize,
    handleIncreaseFontSize,
    feedHook,
    curationHook,
    inboxHook,
    interactionHook,
    handleLocalVote,
    handleLocalComment,
    handleEdit,
    renderContent,
  } = useReaderOrchestration({
    lang,
    t: propT,
    editorFontSize,
    setEditorFontSize,
    onEditPost,
    onComment,
    onVote,
    currentUser,
    mutedUsers,
    targetReaderPost,
    rawInboxData,
  });

  return (
    <div className="flex flex-col h-full bg-[var(--bg-main)] text-[var(--text-main)] overflow-hidden font-sans">
      <ReaderTopHeader
        isReaderHeaderOpen={isReaderHeaderOpen}
        setIsReaderHeaderOpen={setIsReaderHeaderOpen}
        searchTag={feedHook.searchTag}
        setSearchTag={feedHook.setSearchTag}
        handleSearch={feedHook.handleSearch}
        currentUser={currentUser}
        onUserUpdate={onUserUpdate}
        currentFontSize={currentFontSize}
        handleDecreaseFontSize={handleDecreaseFontSize}
        handleIncreaseFontSize={handleIncreaseFontSize}
        voteWeight={voteWeight}
        setVoteWeight={setVoteWeight}
        viewMode={viewMode}
        setViewMode={setViewMode}
        posts={feedHook.displayedPosts}
        curationPosts={curationHook.curationPosts}
        setExpandedPosts={feedHook.setExpandedPosts}
        fetchPosts={feedHook.fetchPosts}
        fetchFavoriteCorePosts={feedHook.fetchFavoriteCorePosts}
        loading={feedHook.loading}
        curationTagInput={curationHook.curationTagInput}
        setCurationTagInput={curationHook.setCurationTagInput}
        fetchCurationFeed={curationHook.fetchCurationFeed}
        isCurationLoading={curationHook.isCurationLoading}
        autoShowInbox={config.autoShowInbox}
        toggleAutoShowInbox={() => setConfig((c) => ({ ...c, autoShowInbox: !c.autoShowInbox }))}
        showInbox={inboxHook.showInbox}
        setShowInbox={inboxHook.setShowInbox}
        hasUnreadInbox={inboxHook.inbox.some((r) => !inboxHook.hiddenReplies.has(r.permlink))}
        showMobileBottomBar={showMobileBottomBar}
        isMobileLayout={isMobileLayout}
        config={config}
        setConfig={setConfig}
        authType={authType}
        keychainAccounts={keychainAccounts}
        vaultAccounts={vaultAccounts}
        onSelectAccount={onSelectAccount}
        onAddKeychainAccount={onAddKeychainAccount}
        onOpenVaultManager={onOpenVaultManager}
        selectedVaultUser={selectedVaultUser}
        t={t}
      />

      <ReaderInboxDrawer
        showInbox={inboxHook.showInbox}
        setShowInbox={inboxHook.setShowInbox}
        isRefreshingInbox={inboxHook.isRefreshingInbox}
        currentUser={currentUser}
        fetchInbox={inboxHook.fetchInbox}
        loadingInbox={inboxHook.loadingInbox}
        inbox={inboxHook.inbox}
        hiddenReplies={inboxHook.hiddenReplies}
        setHiddenReplies={inboxHook.setHiddenReplies}
        parentContext={inboxHook.parentContext}
        fetchParentContext={inboxHook.fetchParentContext}
        expandedInboxThreads={inboxHook.expandedInboxThreads}
        setExpandedInboxThreads={inboxHook.setExpandedInboxThreads}
        respondedReplies={respondedReplies}
        expandedReplies={curationHook.selectedForVote}
        setExpandedReplies={() => {}}
        renderContent={renderContent}
        threads={inboxHook.threads}
        loadingThreads={inboxHook.loadingThreads}
        fetchThread={inboxHook.fetchThread}
        editingReply={inboxHook.editingReply}
        setEditingReply={inboxHook.setEditingReply}
        onUploadImage={onUploadImage}
        handleLocalComment={handleLocalComment}
        config={config}
        revealedImages={revealedImages}
        setRevealedImages={setRevealedImages}
        showMyReplies={inboxHook.showMyReplies}
        setShowMyReplies={inboxHook.setShowMyReplies}
        handleLocalVote={handleLocalVote}
        voteWeight={voteWeight}
        replyingTo={inboxHook.replyingTo}
        setReplyingTo={inboxHook.setReplyingTo}
        floatingCommentBody={inboxHook.floatingCommentBody}
        setFloatingCommentBody={inboxHook.setFloatingCommentBody}
        inboxLimit={inboxHook.inboxLimit}
        t={t}
      />

      <div
        ref={mainScrollRef}
        className={cn(
          'flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar transition-all duration-300',
          inboxHook.showInbox && 'md:mr-[448px]'
        )}
        style={{
          paddingBottom: 'calc(var(--app-bottom-total, 4rem) + 1.5rem)',
        }}
      >
        <div className="max-w-6xl mx-auto w-full space-y-4">
          {viewMode === 'feed' ? (
              <ReaderFeedView
                posts={feedHook.displayedPosts}
                loading={feedHook.loading}
                loadingMore={feedHook.loadingMore}
                hasMoreFeed={feedHook.hasMoreFeed}
                loadMorePosts={feedHook.loadMorePosts}
                hasInitiatedFeed={feedHook.hasInitiatedFeed}
                fetchPosts={feedHook.fetchPosts}
                fetchFavoriteCorePosts={feedHook.fetchFavoriteCorePosts}
                fetchProgress={feedHook.fetchProgress}
                cachedTagBuckets={feedHook.cachedTagBuckets}
                selectedCacheTags={feedHook.selectedCacheTags}
                onToggleCacheTag={feedHook.toggleSelectedCacheTag}
                onClearSelectedCacheTags={feedHook.clearSelectedCacheTags}
                onClearAllTagCache={feedHook.clearAllTagCache}
                expandedPosts={feedHook.expandedPosts}
                togglePost={feedHook.togglePost}
                currentUser={currentUser}
                postComments={feedHook.postComments}
                respondedReplies={respondedReplies}
                config={config}
                setConfig={setConfig}
                renderContent={renderContent}
                handleMouseUp={interactionHook.handleMouseUp}
                revealedImages={revealedImages}
                setRevealedImages={setRevealedImages}
                handleLocalVote={handleLocalVote}
                voteWeight={voteWeight}
                onMuteUser={onMuteUser}
                searchTag={feedHook.searchTag}
                setSearchTag={feedHook.setSearchTag}
                commentingPost={feedHook.commentingPost}
                setCommentingPost={feedHook.setCommentingPost}
                commentBody={feedHook.commentBody}
                setCommentBody={feedHook.setCommentBody}
                handleLocalComment={handleLocalComment}
                handleEdit={handleEdit}
                fetchComments={feedHook.fetchComments}
                loadingComments={feedHook.loadingComments}
                onDeleteComment={onDeleteComment}
                onUploadImage={onUploadImage}
                currentFontSize={currentFontSize}
                currentFontWeight={config.fontWeight || 400}
                mutedUsers={mutedUsersRef.current}
                quotePosition={interactionHook.quotePosition}
                setQuotePosition={interactionHook.setQuotePosition}
                t={t}
              />
            ) : viewMode === 'curation' ? (
              <ReaderCurationView
                currentUser={currentUser}
                isCurationSettingsOpen={curationHook.isCurationSettingsOpen}
                setIsCurationSettingsOpen={curationHook.setIsCurationSettingsOpen}
                curationTagInput={curationHook.curationTagInput}
                setCurationTagInput={curationHook.setCurationTagInput}
                curationTag={curationHook.curationTag}
                setCurationTag={curationHook.setCurationTag}
                curationType={curationHook.curationType}
                setCurationType={curationHook.setCurationType}
                curationPosts={curationHook.curationPosts}
                setCurationPosts={curationHook.setCurationPosts}
                isCurationLoading={curationHook.isCurationLoading}
                curationError={curationHook.curationError}
                curationTemplate={curationHook.curationTemplate}
                setCurationTemplate={curationHook.setCurationTemplate}
                selectedForVote={curationHook.selectedForVote}
                setSelectedForVote={curationHook.setSelectedForVote}
                customWeights={curationHook.customWeights}
                setCustomWeights={curationHook.setCustomWeights}
                curationSort={curationHook.curationSort}
                setCurationSort={curationHook.setCurationSort}
                curationDays={curationHook.curationDays}
                setCurationDays={curationHook.setCurationDays}
                curationColumns={curationHook.curationColumns}
                setCurationColumns={curationHook.setCurationColumns}
                batchVotingStatus={curationHook.batchVotingStatus}
                autoCommentEnabled={curationHook.autoCommentEnabled}
                setAutoCommentEnabled={curationHook.setAutoCommentEnabled}
                individualComments={curationHook.individualComments}
                setIndividualComments={curationHook.setIndividualComments}
                hasInitiatedCuration={curationHook.hasInitiatedCuration}
                fetchCurationFeed={curationHook.fetchCurationFeed}
                processBatchVotes={curationHook.processBatchVotes}
                expandedPosts={feedHook.expandedPosts}
                setExpandedPosts={feedHook.setExpandedPosts}
                togglePost={feedHook.togglePost}
                config={config}
                setConfig={setConfig}
                renderContent={renderContent}
                handleMouseUp={interactionHook.handleMouseUp}
                revealedImages={revealedImages}
                setRevealedImages={setRevealedImages}
                handleLocalVote={handleLocalVote}
                voteWeight={voteWeight}
                setSearchTag={feedHook.setSearchTag}
                handleLocalComment={handleLocalComment}
                onUploadImage={onUploadImage}
                mutedUsers={mutedUsersRef.current}
                onRefilterAll={(nextCfg) => {
                  feedHook.refilterExistingFeed(nextCfg, mutedUsersRef.current);
                  curationHook.refilterCurationPosts(nextCfg, mutedUsersRef.current);
                }}
                t={t}
              />
            ) : viewMode === 'profile' ? (
              <ReaderProfileView
                currentUser={currentUser}
                authType={authType}
                config={config}
                setConfig={setConfig}
                postComments={feedHook.postComments}
                respondedReplies={respondedReplies}
                revealedImages={revealedImages}
                setRevealedImages={setRevealedImages}
                voteWeight={voteWeight}
                expandedPosts={feedHook.expandedPosts}
                togglePost={feedHook.togglePost}
                commentingPost={feedHook.commentingPost}
                setCommentingPost={feedHook.setCommentingPost}
                commentBody={feedHook.commentBody}
                setCommentBody={feedHook.setCommentBody}
                loadingComments={feedHook.loadingComments}
                currentFontSize={currentFontSize}
                mutedUsers={mutedUsersRef.current}
                handleMouseUp={interactionHook.handleMouseUp}
                handleLocalVote={handleLocalVote}
                handleLocalComment={handleLocalComment}
                handleEdit={handleEdit}
                fetchComments={feedHook.fetchComments}
                renderContent={renderContent}
                onDeleteComment={onDeleteComment}
                onUploadImage={onUploadImage}
                onMuteUser={onMuteUser}
                onFollowUser={onFollowUser}
                onClaimRewards={onClaimRewards}
                onOpenVaultManager={onOpenVaultManager}
                setSearchTag={feedHook.setSearchTag}
                t={t}
              />
            ) : viewMode === 'settings' ? (
              <ReaderSettingsView
                config={config}
                setConfig={setConfig}
                currentUser={currentUser}
                showMutedManager={showMutedManager}
                setShowMutedManager={setShowMutedManager}
                loadingMutedManager={loadingMutedManager}
                setLoadingMutedManager={setLoadingMutedManager}
                fetchedMutedUsers={fetchedMutedUsers}
                setFetchedMutedUsers={setFetchedMutedUsers}
                onMuteUser={onMuteUser}
                setViewMode={setViewMode}
                searchTag={feedHook.searchTag}
                setSearchTag={feedHook.setSearchTag}
                hasInitiatedFeed={feedHook.hasInitiatedFeed}
                postsCount={feedHook.posts.length}
                fetchPosts={feedHook.fetchPosts}
                resetActiveFeedTag={feedHook.resetActiveFeedTag}
                refilterExistingFeed={(nextConfig) => feedHook.refilterExistingFeed(nextConfig, mutedUsersRef.current)}
                refilterCurationPosts={(nextConfig) => curationHook.refilterCurationPosts(nextConfig, mutedUsersRef.current)}
                t={t}
              />
            ) : null}
        </div>
      </div>

      <ReaderQuoteTooltip
        quotePosition={interactionHook.quotePosition}
        tooltipRef={interactionHook.tooltipRef}
        tooltipOffset={interactionHook.tooltipOffset}
        handleQuote={interactionHook.handleQuote}
        showPreview={interactionHook.showPreview}
        setShowPreview={interactionHook.setShowPreview}
        setQuotePosition={interactionHook.setQuotePosition}
        commentingPost={feedHook.commentingPost}
        setCommentingPost={feedHook.setCommentingPost}
        setSelectedText={interactionHook.setSelectedText}
        insertFloatingText={interactionHook.insertFloatingText}
        renderContent={renderContent}
        floatingCommentBody={interactionHook.floatingCommentBody}
        setFloatingCommentBody={interactionHook.setFloatingCommentBody}
        handleLocalComment={handleLocalComment}
        onUploadImage={onUploadImage}
        t={t}
      />

      <ReaderQuickPanel
        showQuickPanel={showQuickPanel}
        setShowQuickPanel={setShowQuickPanel}
        viewMode={viewMode}
        searchTag={feedHook.searchTag}
        setSearchTag={feedHook.setSearchTag}
        curationTagInput={curationHook.curationTagInput}
        setCurationTagInput={curationHook.setCurationTagInput}
        handleSearch={feedHook.handleSearch}
        fetchCurationFeed={curationHook.fetchCurationFeed}
        config={config}
        setConfig={setConfig}
        handleDecreaseFontSize={handleDecreaseFontSize}
        handleIncreaseFontSize={handleIncreaseFontSize}
        currentFontSize={currentFontSize}
        fetchPosts={feedHook.fetchPosts}
        fetchFavoriteCorePosts={feedHook.fetchFavoriteCorePosts}
        loading={feedHook.loading}
        isCurationLoading={curationHook.isCurationLoading}
        posts={feedHook.displayedPosts}
        curationPosts={curationHook.curationPosts}
        expandedPosts={feedHook.expandedPosts}
        setExpandedPosts={feedHook.setExpandedPosts}
        authType={authType}
        currentUser={currentUser}
        keychainAccounts={keychainAccounts}
        vaultAccounts={vaultAccounts}
        onSelectAccount={onSelectAccount}
        onAddKeychainAccount={onAddKeychainAccount}
        onOpenVaultManager={onOpenVaultManager}
        selectedVaultUser={selectedVaultUser}
        t={t}
      />

      <ReaderMobileBottomBar
        viewMode={viewMode}
        onSelectViewMode={(mode) => setViewMode(mode)}
        currentUser={currentUser}
        showInbox={inboxHook.showInbox}
        onToggleInbox={() => inboxHook.setShowInbox(!inboxHook.showInbox)}
        inboxCount={inboxHook.inbox.length}
        unreadCount={inboxHook.unreadRepliesCount}
        showQuickPanel={showQuickPanel}
        onToggleQuickPanel={() => setShowQuickPanel((prev) => !prev)}
        onRefresh={() => {
          if (viewMode === 'feed') {
            feedHook.fetchPosts(undefined, { forceRefresh: true });
          } else if (viewMode === 'curation') {
            curationHook.fetchCurationFeed();
          }
        }}
        isLoading={feedHook.loading || curationHook.isCurationLoading}
        onScrollToTop={() => {
          mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        t={t}
      />
    </div>
  );
}
