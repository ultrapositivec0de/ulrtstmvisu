import React, { useState } from 'react';
import {
  Languages,
  Hash,
  Star,
  VolumeX,
  Upload,
  Download,
  Plus,
  X,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { ReaderConfig } from '../../../types';
import { useReaderStore } from '../../../store/readerStore';
import { useTranslation } from '../../../hooks/useTranslation';
import { useReaderActionsContext } from '../../../context/readerActionsContextCore';
import { POPULAR_COMMUNITIES } from '../../../data/communities';
import { saveFileNatively } from '../../../utils/fileSaver';
import {
  SUPPORTED_POST_LANGUAGES,
  parseAuthorListInput,
  buildMuteListJsonPayload,
  parseMuteListJson,
} from '../../../utils/reader/postFilters';

export const ReaderCurationFiltersAndMuteBar: React.FC = () => {
  const { t } = useTranslation();
  const config = useReaderStore((s) => s.config);
  const setConfig = useReaderStore((s) => s.setConfig);
  const { currentUser, mutedUsers, refilterAll } = useReaderActionsContext();

  const [priorityInput, setPriorityInput] = useState('');
  const [muteImportMode, setMuteImportMode] = useState<'merge' | 'replace'>('merge');
  const [muteStatus, setMuteStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const selectedLanguages = config.curationLanguages || [];
  const priorityAuthors = config.priorityAuthors || [];
  const communityTag = config.curationCommunityTag || '';

  const applyConfigUpdate = (updater: (prev: ReaderConfig) => ReaderConfig) => {
    setConfig((prev) => {
      const next = updater(prev);
      refilterAll(next);
      return next;
    });
  };

  const toggleLanguage = (langCode: string) => {
    applyConfigUpdate((prev) => {
      const cur = prev.curationLanguages || [];
      const nextLangs = cur.includes(langCode)
        ? cur.filter((l) => l !== langCode)
        : [...cur, langCode];
      return { ...prev, curationLanguages: nextLangs };
    });
  };

  const handleAddPriorityAuthors = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseAuthorListInput(priorityInput);
    if (parsed.length === 0) return;
    applyConfigUpdate((prev) => ({
      ...prev,
      priorityAuthors: Array.from(new Set([...(prev.priorityAuthors || []), ...parsed])),
    }));
    setPriorityInput('');
  };

  const handleRemovePriorityAuthor = (author: string) => {
    applyConfigUpdate((prev) => ({
      ...prev,
      priorityAuthors: (prev.priorityAuthors || []).filter((a) => a !== author),
    }));
  };

  const combinedMuteList = Array.from(
    new Set([...(config.blackList || []), ...(mutedUsers || [])].map((u) => u.toLowerCase())),
  ).sort();

  const handleExportMuteJson = async () => {
    const jsonStr = buildMuteListJsonPayload(combinedMuteList, currentUser);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    await saveFileNatively(
      blob,
      `steem-mute-list-${new Date().toISOString().split('T')[0]}.json`,
      'application/json',
    );
    setMuteStatus({
      type: 'ok',
      msg: t('muteJsonExportSuccess').replace('{count}', String(combinedMuteList.length)),
    });
  };

  const handleImportMuteJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const imported = parseMuteListJson(String(ev.target?.result || ''));
        applyConfigUpdate((prev) => {
          const nextBlackList =
            muteImportMode === 'replace'
              ? imported
              : Array.from(new Set([...(prev.blackList || []), ...imported]));
          const nextWhiteList = (prev.whiteList || []).filter((u) => !nextBlackList.includes(u));
          return {
            ...prev,
            blackList: nextBlackList,
            whiteList: nextWhiteList,
          };
        });
        setMuteStatus({
          type: 'ok',
          msg: t('muteJsonImportSuccess').replace('{count}', String(imported.length)),
        });
      } catch (err: any) {
        setMuteStatus({
          type: 'err',
          msg: err?.message || t('muteJsonImportError'),
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="bg-[var(--bg-card)]/60 border border-token rounded-2xl p-4 space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Language Filter */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-token flex items-center gap-1.5">
              <Languages size={14} className="text-cyan-400" />
              {t('curationLangFilterTitle')}
            </span>
            {selectedLanguages.length > 0 && (
              <button
                type="button"
                onClick={() => applyConfigUpdate((prev) => ({ ...prev, curationLanguages: [] }))}
                className="text-[10px] text-cyan-400 hover:underline cursor-pointer"
              >
                {t('curationLangAll')}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyConfigUpdate((prev) => ({ ...prev, curationLanguages: [] }))}
              className={cn(
                'px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer',
                selectedLanguages.length === 0
                  ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-400'
                  : 'surface-main border-token text-muted-token hover:text-primary',
              )}
            >
              {t('curationLangAll')}
            </button>
            {SUPPORTED_POST_LANGUAGES.map((langItem) => {
              const active = selectedLanguages.includes(langItem.code);
              return (
                <button
                  key={langItem.code}
                  type="button"
                  onClick={() => toggleLanguage(langItem.code)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer',
                    active
                      ? 'bg-purple-500/20 border-purple-500/60 text-purple-300'
                      : 'surface-main border-token text-muted-token hover:text-primary',
                  )}
                >
                  {langItem.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Community / Hive-* Local Filter */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-token flex items-center gap-1.5">
              <Hash size={14} className="text-purple-400" />
              {t('curationCommunityFilterTitle')}
            </span>
            {communityTag && (
              <button
                type="button"
                onClick={() =>
                  applyConfigUpdate((prev) => ({ ...prev, curationCommunityTag: '' }))
                }
                className="text-[10px] text-red-400 hover:underline cursor-pointer"
              >
                {t('clear')}
              </button>
            )}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={communityTag}
              onChange={(e) =>
                applyConfigUpdate((prev) => ({
                  ...prev,
                  curationCommunityTag: e.target.value,
                }))
              }
              placeholder="hive-145157..."
              className="flex-1 min-h-[34px] surface-input border rounded-lg px-3 py-1 text-xs outline-none focus:ring-1 focus:ring-purple-500"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {POPULAR_COMMUNITIES.slice(0, 4).map((c) => {
              const active = communityTag.trim().toLowerCase() === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    applyConfigUpdate((prev) => ({
                      ...prev,
                      curationCommunityTag: active ? '' : c.id,
                    }))
                  }
                  className={cn(
                    'px-2 py-0.5 rounded text-[10px] font-medium border transition-colors cursor-pointer',
                    active
                      ? 'bg-purple-500/20 border-purple-500/50 text-purple-300'
                      : 'surface-main border-token text-muted-token hover:text-primary',
                  )}
                >
                  {c.id}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Priority Authors */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-token flex items-center gap-1.5">
              <Star size={14} className="text-amber-400" />
              {t('curationPriorityAuthorsTitle')} ({priorityAuthors.length})
            </span>
            <label className="flex items-center gap-1.5 cursor-pointer text-[10px] text-muted-token hover:text-primary">
              <input
                type="checkbox"
                checked={Boolean(config.onlyPriorityAuthors)}
                onChange={(e) =>
                  applyConfigUpdate((prev) => ({
                    ...prev,
                    onlyPriorityAuthors: e.target.checked,
                  }))
                }
                className="accent-amber-500"
              />
              <span>{t('curationPriorityOnly')}</span>
            </label>
          </div>
          <form onSubmit={handleAddPriorityAuthors} className="flex gap-1.5">
            <input
              type="text"
              value={priorityInput ?? ''}
              onChange={(e) => setPriorityInput(e.target.value)}
              placeholder={t('addUsernamePlaceholder')}
              className="flex-1 min-h-[34px] surface-input border rounded-lg px-3 py-1 text-xs outline-none focus:ring-1 focus:ring-amber-500"
            />
            <button
              type="submit"
              className="px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus size={13} />
              <span>{t('add')}</span>
            </button>
          </form>
          {priorityAuthors.length > 0 && (
            <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto custom-scrollbar">
              {priorityAuthors.map((author) => (
                <span
                  key={author}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300"
                >
                  @{author}
                  <button
                    type="button"
                    onClick={() => handleRemovePriorityAuthor(author)}
                    className="hover:text-red-400 cursor-pointer"
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. Mute List JSON Export / Import Bar */}
      <div className="pt-3 border-t border-subtle-token flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-secondary">
          <VolumeX size={15} className="text-red-400 shrink-0" />
          <span className="font-bold">{t('muteListJsonTitle')}:</span>
          <span className="font-mono tabular-nums text-muted-token">
            {combinedMuteList.length} {t('muteListAccountsCount')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center surface-main p-0.5 rounded-lg border border-token text-[10px]">
            <button
              type="button"
              onClick={() => setMuteImportMode('merge')}
              className={cn(
                'px-2 py-1 rounded font-bold cursor-pointer transition-colors',
                muteImportMode === 'merge' ? 'surface-card text-cyan-400' : 'text-muted-token',
              )}
            >
              {t('muteJsonModeMerge')}
            </button>
            <button
              type="button"
              onClick={() => setMuteImportMode('replace')}
              className={cn(
                'px-2 py-1 rounded font-bold cursor-pointer transition-colors',
                muteImportMode === 'replace' ? 'surface-card text-red-400' : 'text-muted-token',
              )}
            >
              {t('muteJsonModeReplace')}
            </button>
          </div>

          <label className="px-3 py-1.5 surface-card hover:surface-card-hover border border-token rounded-lg text-xs font-bold text-secondary hover:text-primary flex items-center gap-1.5 cursor-pointer transition-colors">
            <Upload size={14} className="text-cyan-400" />
            <span>{t('muteJsonImportBtn')}</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportMuteJson}
            />
          </label>

          <button
            type="button"
            onClick={() => void handleExportMuteJson()}
            className="px-3 py-1.5 surface-card hover:surface-card-hover border border-token rounded-lg text-xs font-bold text-secondary hover:text-primary flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Download size={14} className="text-purple-400" />
            <span>{t('muteJsonExportBtn')}</span>
          </button>
        </div>
      </div>

      {muteStatus && (
        <div
          className={cn(
            'text-xs flex items-center gap-1.5 px-3 py-2 rounded-xl border',
            muteStatus.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-red-500/10 border-red-500/30 text-red-400',
          )}
        >
          {muteStatus.type === 'ok' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
          <span>{muteStatus.msg}</span>
        </div>
      )}
    </div>
  );
};
