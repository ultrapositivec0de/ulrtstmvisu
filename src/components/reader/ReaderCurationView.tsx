import React from 'react';
import { RefreshCw, Zap } from 'lucide-react';
import { cn } from '../../lib/utils';
import { ReaderConfig, SteemPost } from '../../types';
import { ReaderCurationSettingsPanel } from './curation/ReaderCurationSettingsPanel';
import { ReaderCurationFiltersAndMuteBar } from './curation/ReaderCurationFiltersAndMuteBar';
import { ReaderCurationActionBar } from './curation/ReaderCurationActionBar';
import { ReaderCurationPostCard } from './curation/ReaderCurationPostCard';

export interface ReaderCurationViewProps {
  currentUser?: string | null;
  isCurationSettingsOpen: boolean;
  setIsCurationSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  curationTagInput: string;
  setCurationTagInput: (tag: string) => void;
  curationTag: string;
  setCurationTag: (tag: string) => void;
  curationType: 'posts' | 'comments';
  setCurationType: (type: 'posts' | 'comments') => void;
  curationPosts: SteemPost[];
  setCurationPosts: React.Dispatch<React.SetStateAction<SteemPost[]>>;
  isCurationLoading: boolean;
  curationError: string | null;
  curationTemplate: string;
  setCurationTemplate: (t: string) => void;
  selectedForVote: Set<string>;
  setSelectedForVote: React.Dispatch<React.SetStateAction<Set<string>>>;
  customWeights: Record<string, number>;
  setCustomWeights: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  curationSort: 'new' | 'length';
  setCurationSort: (sort: 'new' | 'length') => void;
  curationDays: number;
  setCurationDays: (d: number) => void;
  curationColumns: number;
  setCurationColumns: React.Dispatch<React.SetStateAction<number>>;
  batchVotingStatus: { active: boolean; current: number; total: number };
  autoCommentEnabled: boolean;
  setAutoCommentEnabled: (enabled: boolean) => void;
  individualComments: Record<string, string>;
  setIndividualComments: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  hasInitiatedCuration: boolean;
  fetchCurationFeed: (overrideTag?: string | React.MouseEvent) => Promise<void>;
  processBatchVotes: () => Promise<void>;
  expandedPosts: Set<string>;
  setExpandedPosts: React.Dispatch<React.SetStateAction<Set<string>>>;
  togglePost: (post: SteemPost) => void;
  config: ReaderConfig;
  setConfig: React.Dispatch<React.SetStateAction<ReaderConfig>>;
  renderContent: (body: string, permlink?: string) => string;
  handleMouseUp: (post: SteemPost, e?: React.MouseEvent | MouseEvent) => void;
  revealedImages: Set<string>;
  setRevealedImages: React.Dispatch<React.SetStateAction<Set<string>>>;
  handleLocalVote: (author: string, permlink: string, weight: number) => Promise<void>;
  voteWeight: number;
  setSearchTag: (tag: string) => void;
  handleLocalComment: (
    parentAuthor: string,
    parentPermlink: string,
    body: string,
    editPermlink?: string,
  ) => Promise<void>;
  onUploadImage?: (file: File) => Promise<string>;
  mutedUsers?: string[];
  onRefilterAll?: (nextConfig: ReaderConfig) => void;
  t: (key: any) => string;
}

export const ReaderCurationView: React.FC<ReaderCurationViewProps> = React.memo(({
  currentUser,
  isCurationSettingsOpen,
  setIsCurationSettingsOpen,
  curationTagInput,
  setCurationTagInput,
  curationTag,
  curationType,
  setCurationType,
  curationPosts,
  isCurationLoading,
  curationError,
  curationTemplate,
  setCurationTemplate,
  selectedForVote,
  setSelectedForVote,
  customWeights,
  setCustomWeights,
  curationSort,
  setCurationSort,
  curationDays,
  setCurationDays,
  curationColumns,
  setCurationColumns,
  batchVotingStatus,
  autoCommentEnabled,
  setAutoCommentEnabled,
  individualComments,
  setIndividualComments,
  hasInitiatedCuration,
  fetchCurationFeed,
  processBatchVotes,
  expandedPosts,
  setExpandedPosts,
  config,
  setConfig,
  renderContent,
  handleMouseUp,
  revealedImages,
  setRevealedImages,
  voteWeight,
  mutedUsers = [],
  onRefilterAll,
  t,
}) => {
  return (
    <div key="reader-view-curation" className="space-y-6">
      <ReaderCurationSettingsPanel
        isCurationSettingsOpen={isCurationSettingsOpen}
        setIsCurationSettingsOpen={setIsCurationSettingsOpen}
        curationTagInput={curationTagInput}
        setCurationTagInput={setCurationTagInput}
        curationTag={curationTag}
        curationType={curationType}
        setCurationType={setCurationType}
        isCurationLoading={isCurationLoading}
        curationTemplate={curationTemplate}
        setCurationTemplate={setCurationTemplate}
        curationSort={curationSort}
        setCurationSort={setCurationSort}
        curationDays={curationDays}
        setCurationDays={setCurationDays}
        autoCommentEnabled={autoCommentEnabled}
        setAutoCommentEnabled={setAutoCommentEnabled}
        fetchCurationFeed={fetchCurationFeed}
        config={config}
        setConfig={setConfig}
        t={t}
      />

      <ReaderCurationFiltersAndMuteBar
        currentUser={currentUser}
        config={config}
        setConfig={setConfig}
        mutedUsers={mutedUsers}
        onRefilterAll={onRefilterAll}
        t={t}
      />

      <ReaderCurationActionBar
        currentUser={currentUser}
        voteWeight={voteWeight}
        curationError={curationError}
        curationPosts={curationPosts}
        curationColumns={curationColumns}
        setCurationColumns={setCurationColumns}
        selectedForVote={selectedForVote}
        setSelectedForVote={setSelectedForVote}
        batchVotingStatus={batchVotingStatus}
        fetchCurationFeed={fetchCurationFeed}
        processBatchVotes={processBatchVotes}
        t={t}
      />

      {isCurationLoading && curationPosts.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-token">
          <RefreshCw className="animate-spin mb-4 text-purple-400" size={32} />
          <p className="text-sm font-medium">{t('analyzingCommunity')}</p>
        </div>
      )}

      {!hasInitiatedCuration && !isCurationLoading && (
        <div className="flex flex-col items-center justify-center py-32 text-muted-token border-2 border-dashed border-token rounded-3xl bg-[var(--bg-sidebar)]/10">
          <Zap size={48} className="mb-4 opacity-20 text-purple-400" />
          <p className="text-lg font-bold text-secondary">{t('readyToCurate')}</p>
          <p className="text-xs mb-8 max-w-xs text-center text-muted-token">
            {t('curationStartHint')}
          </p>
          <button
            onClick={fetchCurationFeed}
            className="px-8 py-3 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-purple-900/20 active:scale-95 flex items-center gap-2"
          >
            <RefreshCw size={20} />
            {t('startScan')}
          </button>
        </div>
      )}

      <div
        className={cn(
          'grid grid-cols-1 gap-6',
          curationColumns === 2
            ? 'md:grid-cols-2'
            : curationColumns === 3
              ? 'md:grid-cols-2 lg:grid-cols-3'
              : 'md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
        )}
      >
        {curationPosts.map((post) => {
          const postKey = `${post.author}/${post.permlink}`;
          return (
            <ReaderCurationPostCard
              key={postKey}
              currentUser={currentUser}
              post={post}
              isSelected={selectedForVote.has(post.permlink)}
              isExpanded={expandedPosts.has(postKey)}
              weight={customWeights[post.permlink] || voteWeight}
              config={config}
              revealedImages={revealedImages}
              setRevealedImages={setRevealedImages}
              individualComments={individualComments}
              setIndividualComments={setIndividualComments}
              setSelectedForVote={setSelectedForVote}
              setExpandedPosts={setExpandedPosts}
              setCustomWeights={setCustomWeights}
              renderContent={renderContent}
              handleMouseUp={handleMouseUp}
              t={t}
            />
          );
        })}
      </div>

      {curationPosts.length === 0 && !isCurationLoading && hasInitiatedCuration && (
        <div className="flex flex-col items-center justify-center py-20 bg-[var(--bg-sidebar)]/30 rounded-3xl border border-dashed border-token">
          <div className="p-4 surface-card rounded-full mb-4">
            <Zap size={32} className="text-muted-token" />
          </div>
          <p className="text-lg font-bold text-secondary">{t('queueEmpty')}</p>
          <p className="text-sm text-muted-token text-center max-w-xs">
            {t('queueEmptyDesc')}
          </p>
          <button
            onClick={fetchCurationFeed}
            className="mt-6 text-purple-400 font-bold hover:underline flex items-center gap-2"
          >
            <RefreshCw size={18} /> {t('scanAgain')}
          </button>
        </div>
      )}
    </div>
  );
});
