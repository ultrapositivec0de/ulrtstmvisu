import React from 'react';
import { saveFileNatively } from '../../../utils/fileSaver';
import {
  Briefcase,
  ChevronUp,
  ChevronDown,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../../lib/utils';
import { ReaderConfig } from '../../../types';
import { POPULAR_COMMUNITIES, POPULAR_TAGS } from '../../../data/communities';

interface ReaderCurationSettingsPanelProps {
  isCurationSettingsOpen: boolean;
  setIsCurationSettingsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  curationTagInput: string;
  setCurationTagInput: (tag: string) => void;
  curationTag: string;
  curationType: 'posts' | 'comments';
  setCurationType: (type: 'posts' | 'comments') => void;
  isCurationLoading: boolean;
  curationTemplate: string;
  setCurationTemplate: (t: string) => void;
  curationSort: 'new' | 'length';
  setCurationSort: (sort: 'new' | 'length') => void;
  curationDays: number;
  setCurationDays: (d: number) => void;
  autoCommentEnabled: boolean;
  setAutoCommentEnabled: (enabled: boolean) => void;
  fetchCurationFeed: (overrideTag?: string | React.MouseEvent) => Promise<void>;
  config: ReaderConfig;
  setConfig: React.Dispatch<React.SetStateAction<ReaderConfig>>;
  t: (key: any) => string;
}

export const ReaderCurationSettingsPanel: React.FC<ReaderCurationSettingsPanelProps> = ({
  isCurationSettingsOpen,
  setIsCurationSettingsOpen,
  curationTagInput,
  setCurationTagInput,
  curationTag,
  curationType,
  setCurationType,
  isCurationLoading,
  curationTemplate,
  setCurationTemplate,
  curationSort,
  setCurationSort,
  curationDays,
  setCurationDays,
  autoCommentEnabled,
  setAutoCommentEnabled,
  fetchCurationFeed,
  config,
  setConfig,
  t,
}) => {
  return (
    <div className="surface-sidebar border border-token rounded-2xl p-6 shadow-2xl relative overflow-hidden">
      <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
        <Briefcase size={120} className="text-purple-500" />
      </div>

      <div className="relative z-10">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-2xl font-bold text-primary flex items-center gap-3">
            <div className="p-2 bg-purple-500/10 rounded-xl">
              <Briefcase size={24} className="text-purple-400" />
            </div>
            Curation Dashboard
          </h2>
          <button
            onClick={() => setIsCurationSettingsOpen(!isCurationSettingsOpen)}
            className="p-2 surface-card hover:surface-card-hover text-muted-token hover:text-primary rounded-xl transition-colors border border-token"
            title={isCurationSettingsOpen ? t('collapseSettings') : t('expandSettings')}
          >
            {isCurationSettingsOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          </button>
        </div>
        {isCurationSettingsOpen && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-muted-token text-sm mb-6 max-w-xl"
          >
            {t('curationDesc')}
          </motion.p>
        )}

        <AnimatePresence initial={false}>
          {isCurationSettingsOpen && (
            <motion.div
              key="reader-curation-settings-panel"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-hidden"
            >
              {/* Column 1: Main Target & Communities */}
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-muted-token uppercase tracking-widest mb-1.5 block">
                    {t('communityTarget')}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={curationTagInput || ''}
                      onChange={(e) => setCurationTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (curationTagInput.startsWith('#')) {
                            const tag = curationTagInput.substring(1).trim();
                            if (tag && !config.tags.includes(tag)) {
                              setConfig((c) => ({
                                ...c,
                                tags: [...c.tags, tag],
                              }));
                              setCurationTagInput('');
                            }
                          } else {
                            fetchCurationFeed(curationTagInput.trim());
                          }
                        }
                      }}
                      className="flex-1 surface-input border rounded-xl px-4 py-2 text-sm outline-none focus:ring-1 focus:ring-purple-500 placeholder:text-[var(--text-muted)]"
                      placeholder={t('curationTagPlaceholder')}
                    />
                    <button
                      onClick={() => fetchCurationFeed(curationTagInput.trim())}
                      disabled={isCurationLoading}
                      className="px-4 bg-purple-600 hover:bg-purple-500 text-white rounded-xl transition-all disabled:opacity-50"
                    >
                      {isCurationLoading ? (
                        <RefreshCw size={18} className="animate-spin" />
                      ) : (
                        <Search size={18} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_COMMUNITIES.map((comm, idx) => (
                    <button
                      key={`cur-comm-${comm.id}-${idx}`}
                      onClick={() => {
                        fetchCurationFeed(comm.id);
                      }}
                      className={cn(
                        'px-2 py-1 rounded-lg text-[10px] font-bold border transition-all',
                        curationTag === comm.id
                          ? 'bg-purple-500/20 border-purple-500 text-purple-400'
                          : 'surface-main border-token text-muted-token hover:border-[var(--border-focus)]',
                      )}
                      title={comm.desc}
                    >
                      {comm.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Column 2: Filters & Selection */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-muted-token uppercase tracking-widest">
                    {t('filterOptions')}
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <span className="text-[10px] text-muted-token group-hover:text-primary">
                      {t('strictMatch')}
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(config.strictTagMode)}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          strictTagMode: e.target.checked,
                        }))
                      }
                      className="accent-purple-500 ml-1"
                    />
                  </label>
                </div>

                <div className="bg-[var(--bg-main)]/50 border border-token rounded-xl p-3 min-h-[80px]">
                  <div className="flex flex-wrap gap-2 mb-2">
                    {config.tags.filter(Boolean).length > 0 ? (
                      config.tags.filter(Boolean).map((tagItem, idx) => (
                        <span
                          key={`reader-tag-${tagItem}-${idx}`}
                          className="flex items-center gap-1 bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded-full text-[10px] font-bold border border-purple-500/20"
                        >
                          #{tagItem}
                          <X
                            size={14}
                            className="cursor-pointer hover:text-red-400 ml-1"
                            onClick={() =>
                              setConfig((c) => ({
                                ...c,
                                tags: c.tags.filter((tag) => tag !== tagItem),
                              }))
                            }
                          />
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-muted-token italic">
                        {t('noTagsFiltered')}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1 opacity-60">
                    {POPULAR_TAGS.filter(Boolean)
                      .filter((tagItem) => !config.tags.includes(tagItem))
                      .map((tagItem, idx) => (
                        <button
                          key={`reader-pop-tag-${tagItem}-${idx}`}
                          onClick={() =>
                            setConfig((c) => ({
                              ...c,
                              tags: [...c.tags, tagItem],
                            }))
                          }
                          className="text-[10px] text-muted-token border border-token px-2 py-0.5 rounded hover:border-[var(--border-focus)] hover:text-primary"
                        >
                          +{tagItem}
                        </button>
                      ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-token uppercase tracking-widest block">
                      {t('type')}
                    </label>
                    <div className="flex surface-main p-0.5 rounded-lg border border-token">
                      <button
                        onClick={() => setCurationType('comments')}
                        className={cn(
                          'flex-1 py-1 text-[10px] font-bold rounded transition-all',
                          curationType === 'comments'
                            ? 'bg-purple-600 text-white'
                            : 'text-muted-token hover:text-primary',
                        )}
                      >
                        {t('comments')}
                      </button>
                      <button
                        onClick={() => setCurationType('posts')}
                        className={cn(
                          'flex-1 py-1 text-[10px] font-bold rounded transition-all',
                          curationType === 'posts'
                            ? 'bg-purple-600 text-white'
                            : 'text-muted-token hover:text-primary',
                        )}
                      >
                        {t('posts')}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-token uppercase tracking-widest block">
                      {t('sort')}
                    </label>
                    <div className="flex surface-main p-0.5 rounded-lg border border-token">
                      <button
                        onClick={() => setCurationSort('new')}
                        className={cn(
                          'flex-1 py-1 text-[10px] font-bold rounded transition-all',
                          curationSort === 'new'
                            ? 'surface-card text-purple-400'
                            : 'text-muted-token hover:text-primary',
                        )}
                      >
                        {t('newest')}
                      </button>
                      <button
                        onClick={() => setCurationSort('length')}
                        className={cn(
                          'flex-1 py-1 text-[10px] font-bold rounded transition-all',
                          curationSort === 'length'
                            ? 'surface-card text-purple-400'
                            : 'text-muted-token hover:text-primary',
                        )}
                      >
                        {t('length')}
                      </button>
                    </div>
                  </div>
                  <div className="col-span-3 sm:col-span-1 space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-token uppercase tracking-widest block">
                      {t('ageLimit')}
                    </label>
                    <div className="flex surface-main p-0.5 rounded-lg border border-token h-[28px] items-center">
                      <input
                        type="number"
                        min="1"
                        max="365"
                        value={Number.isFinite(curationDays) ? curationDays : 7}
                        onChange={(e) =>
                          setCurationDays(
                            Math.max(1, Math.min(365, Number(e.target.value) || 1)),
                          )
                        }
                        className="w-full bg-transparent text-center text-[10px] font-bold text-purple-400 outline-none"
                      />
                      <span className="text-[9px] text-muted-token pr-2">{t('days')}</span>
                    </div>
                    {curationDays > 7 && (
                      <p className="text-[10px] text-amber-400/90 leading-snug">
                        {t('curationOlderHint')}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Column 3: Response Template */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-muted-token uppercase tracking-widest block">
                    Response Template
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <span className="text-[10px] text-muted-token group-hover:text-primary">
                      {t('autoReplyAfterVote')}
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(autoCommentEnabled)}
                      onChange={(e) => setAutoCommentEnabled(e.target.checked)}
                      className="accent-purple-500 ml-1"
                    />
                  </label>
                </div>
                <textarea
                  value={curationTemplate || ''}
                  onChange={(e) => setCurationTemplate(e.target.value)}
                  className="w-full surface-input border rounded-xl p-3 h-[80px] text-xs outline-none focus:ring-1 focus:ring-purple-500 custom-scrollbar resize-none"
                  placeholder={t('curationTemplatePlaceholder')}
                />

                <div className="mt-3 flex items-center justify-between bg-[var(--bg-sidebar)]/50 p-2 rounded-lg border border-token gap-2">
                  <label className="flex items-center gap-1.5 cursor-pointer group">
                    <input
                      type="checkbox"
                      checked={!!config.enableVoteLogging}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          enableVoteLogging: e.target.checked,
                        }))
                      }
                      className="accent-purple-500"
                    />
                    <span className="text-[10px] text-muted-token group-hover:text-primary uppercase font-bold tracking-tight">
                      {t('logVotes')}
                    </span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        localStorage.removeItem('steem_vote_logs');
                        const btn = e.currentTarget;
                        const orig = btn.innerText;
                        btn.innerText = 'Cleared!';
                        setTimeout(() => { btn.innerText = orig; }, 1500);
                      }}
                      className="text-[9px] font-bold uppercase px-2 py-1 surface-card hover:bg-red-900 text-muted-token hover:text-red-200 rounded transition"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={async (e) => {
                        try {
                          const logsStr = localStorage.getItem('steem_vote_logs');
                          const logs = logsStr ? JSON.parse(logsStr) : [];
                          if (logs.length === 0) {
                            const btn = e.currentTarget;
                            const orig = btn.innerText;
                            btn.innerText = 'Empty!';
                            setTimeout(() => { btn.innerText = orig; }, 1500);
                            return;
                          }
                          const mdHeader = '| Nickname | Link | Weight | Type | Date |\n|---|---|---|---|---|\n';
                          const mdBody = logs.map((l: any) => `| @${l.author} | [link](https://steemit.com/@${l.author}/${l.permlink}) | ${l.weight}% | ${l.isComment ? 'Comment' : 'Post'} | ${new Date(l.timestamp).toLocaleDateString()} |`).join('\n');
                          const blob = new Blob([mdHeader + mdBody], { type: 'text/markdown;charset=utf-8;' });
                          await saveFileNatively(
                            blob,
                            `curation-votes-${new Date().toISOString().split('T')[0]}.md`,
                            'text/markdown',
                          );
                        } catch (err) {
                          console.error('Export failed', err);
                        }
                      }}
                      className="text-[9px] font-bold uppercase px-2 py-1 bg-cyan-600 hover:bg-cyan-500 text-on-accent rounded transition shadow"
                    >
                      {t('exportMd')}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
