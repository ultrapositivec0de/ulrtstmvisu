import React from 'react';
import {
  VolumeX,
  Upload,
  Download,
  Trash2,
  UserCheck,
  UserX,
  RefreshCw,
  Filter,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../../lib/utils';
import { ReaderConfig } from '../../../types';
import { callWithFallback } from '../../../lib/steem';
import { saveFileNatively } from '../../../utils/fileSaver';
import { buildMuteListJsonPayload, parseMuteListJson } from '../../../utils/reader/postFilters';

interface UserFilterListColumnProps {
  variant: 'whitelist' | 'blacklist';
  list: string[];
  onImport: (items: string[]) => void;
  onAddItems: (items: string[]) => void;
  onRemoveItem: (username: string) => void;
  t: (key: any) => string;
}

const UserFilterListColumn: React.FC<UserFilterListColumnProps> = ({
  variant,
  list,
  onImport,
  onAddItems,
  onRemoveItem,
  t,
}) => {
  const isWhite = variant === 'whitelist';

  const handleAddFromInput = (input: HTMLInputElement | null) => {
    if (!input) return;
    const raw = input.value.trim().toLowerCase();
    if (!raw) return;
    const items = raw.split(/[\s,]+/).map(s => s.replace('@', '').trim()).filter(Boolean);
    if (items.length > 0) {
      onAddItems(items);
      input.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className={cn("flex items-center gap-2", isWhite ? "text-green-500" : "text-red-500")}>
          {isWhite ? <UserCheck size={20} /> : <UserX size={20} />}
          <h3 className="text-sm font-bold uppercase tracking-wider">
            {t(isWhite ? 'whiteList' : 'blackList')} (<span className="tabular-nums">{list.length}</span>)
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <label
            className="cursor-pointer p-1.5 hover:surface-card rounded text-muted-token hover:text-primary transition-colors"
            title={t(isWhite ? 'importWhitelist' : 'importBlacklist')}
          >
            <Upload size={18} />
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (event) => {
                  try {
                    const parsedUsers = isWhite
                      ? (() => {
                          const parsed = JSON.parse(event.target?.result as string);
                          return Array.isArray(parsed)
                            ? parsed.map((u: any) => String(u || '').trim().replace(/^@+/, '').toLowerCase()).filter(Boolean)
                            : [];
                        })()
                      : parseMuteListJson(event.target?.result as string);
                    if (parsedUsers.length > 0) {
                      onImport(parsedUsers);
                    }
                  } catch (err) {
                    console.error(`Failed to parse ${variant} JSON`, err);
                  }
                };
                reader.readAsText(file);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={async () => {
              const payload = isWhite
                ? JSON.stringify(list, null, 2)
                : buildMuteListJsonPayload(list);
              const blob = new Blob([payload], { type: 'application/json' });
              await saveFileNatively(
                blob,
                `${variant}_export_${new Date().toISOString().split('T')[0]}.json`,
                'application/json',
              );
            }}
            className="p-1.5 hover:surface-card rounded text-muted-token hover:text-primary transition-colors cursor-pointer"
            title={t(isWhite ? 'exportWhitelist' : 'exportBlacklist')}
          >
            <Download size={18} />
          </button>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex gap-2">
          <input
            type="text"
            placeholder={t('addUsernamePlaceholder')}
            className={cn(
              "flex-1 surface-input border rounded-lg px-3 py-1.5 text-sm outline-none focus:ring-1",
              isWhite ? "focus:ring-green-500" : "focus:ring-red-500"
            )}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleAddFromInput(e.target as HTMLInputElement);
              }
            }}
          />
          <button
            type="button"
            onClick={(e) => handleAddFromInput(e.currentTarget.previousElementSibling as HTMLInputElement)}
            className={cn(
              "px-3 py-1.5 border rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0",
              isWhite
                ? "bg-green-600/20 hover:bg-green-600/30 text-green-400 border-green-500/30"
                : "bg-red-600/20 hover:bg-red-600/30 text-red-400 border-red-500/30"
            )}
          >
            {t('add')}
          </button>
        </div>
        <p className="text-[11px] text-muted-token px-1">
          {t('pressEnterToAdd')}
        </p>
      </div>

      <div className="p-3 surface-main rounded-xl border border-token h-32 overflow-y-auto custom-scrollbar space-y-1">
        {list.filter(Boolean).map((username, idx) => (
          <div
            key={`${variant}-user-${username}-${idx}`}
            className="flex items-center justify-between group py-1 border-b border-subtle-token last:border-0 text-sm"
          >
            <span>@{username}</span>
            <button
              type="button"
              onClick={() => onRemoveItem(username)}
              className="p-1 text-muted-token hover:text-red-500 cursor-pointer"
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

interface ReaderSettingsAccountListsSectionProps {
  config: ReaderConfig;
  setConfig: React.Dispatch<React.SetStateAction<ReaderConfig>>;
  currentUser?: string | null;
  showMutedManager: boolean;
  setShowMutedManager: React.Dispatch<React.SetStateAction<boolean>>;
  loadingMutedManager: boolean;
  setLoadingMutedManager: React.Dispatch<React.SetStateAction<boolean>>;
  fetchedMutedUsers: string[];
  setFetchedMutedUsers: React.Dispatch<React.SetStateAction<string[]>>;
  onMuteUser?: (username: string, mute: boolean) => Promise<void>;
  onRefilterAll?: (nextConfig: ReaderConfig) => void;
  t: (key: any) => string;
}

export const ReaderSettingsAccountListsSection: React.FC<ReaderSettingsAccountListsSectionProps> = ({
  config,
  setConfig,
  currentUser,
  showMutedManager,
  setShowMutedManager,
  loadingMutedManager,
  setLoadingMutedManager,
  fetchedMutedUsers,
  setFetchedMutedUsers,
  onMuteUser,
  onRefilterAll,
  t,
}) => {
  return (
    <section className="space-y-4">
      <div>
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-400">
          <Filter size={15} />
          <span>{t('settingsSectionSharedFilters')}</span>
        </div>
        <p className="text-xs text-muted-token mt-1">{t('settingsSharedFiltersNote')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="flex items-center gap-4 p-4 bg-[var(--bg-card)]/50 rounded-xl border border-subtle-token">
          <div className="flex-1">
            <h4 className="font-bold">{t('onlyWhitelistMode')}</h4>
            <p className="text-xs text-muted-token">{t('onlyWhitelistDesc')}</p>
          </div>
          <button
            type="button"
            onClick={() =>
              setConfig((c) => ({
                ...c,
                onlyWhitelist: !c.onlyWhitelist,
              }))
            }
            className={cn(
              'w-12 h-7 rounded-full transition-all relative shrink-0 cursor-pointer',
              config.onlyWhitelist ? 'bg-cyan-500' : 'surface-card-hover',
            )}
          >
            <div
              className={cn(
                'absolute top-1 size-5 bg-[var(--switch-thumb)] rounded-full transition-all',
                config.onlyWhitelist ? 'left-6' : 'left-1',
              )}
            />
          </button>
        </div>

        <div className="flex items-center gap-4 p-4 bg-[var(--bg-card)]/50 rounded-xl border border-subtle-token">
          <div className="flex-1">
            <h4 className="font-bold flex items-center gap-2">
              {t('excludeMutedAccounts')}
            </h4>
            <p className="text-xs text-muted-token">{t('excludeMutedDesc')}</p>
          </div>
          <button
            type="button"
            onClick={() =>
              setConfig((c) => ({
                ...c,
                excludeMuted: !c.excludeMuted,
              }))
            }
            className={cn(
              'w-12 h-7 rounded-full transition-all relative shrink-0 cursor-pointer',
              config.excludeMuted ? 'bg-cyan-500' : 'surface-card-hover',
            )}
          >
            <div
              className={cn(
                'absolute top-1 size-5 bg-[var(--switch-thumb)] rounded-full transition-all',
                config.excludeMuted ? 'left-6' : 'left-1',
              )}
            />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-4 bg-[var(--bg-card)]/50 rounded-xl border border-subtle-token">
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1">
            <h4 className="font-bold flex items-center gap-2">
              <VolumeX size={20} className="text-red-400" /> {t('manageMutedAccounts')}
            </h4>
            <p className="text-xs text-muted-token">
              {t('manageMutedDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              if (!currentUser) return;
              setShowMutedManager(!showMutedManager);
              if (!showMutedManager) {
                setLoadingMutedManager(true);
                try {
                  const result = await callWithFallback(
                    'condenser_api.get_following',
                    [currentUser, '', 'ignore', 1000],
                  );
                  if (result && Array.isArray(result)) {
                    const usernames: string[] = result.map((f: any) => f.following);
                    setFetchedMutedUsers(Array.from(new Set(usernames)));
                  }
                } catch (e) {
                  console.error(e);
                } finally {
                  setLoadingMutedManager(false);
                }
              } else {
                setFetchedMutedUsers([]);
              }
            }}
            className="min-h-[44px] sm:min-h-[36px] px-4 py-1.5 rounded-lg text-sm font-bold surface-sidebar border border-token hover:border-cyan-500 text-secondary transition-all font-mono cursor-pointer shrink-0"
          >
            {showMutedManager ? t('hideList') : t('loadList')}
          </button>
        </div>

        <AnimatePresence>
          {showMutedManager && (
            <motion.div
              key="reader-muted-manager-panel"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              {loadingMutedManager ? (
                <div className="flex justify-center p-4 text-cyan-500">
                  <RefreshCw className="animate-spin" size={20} />
                </div>
              ) : (
                <div className="p-3 surface-main rounded-xl border border-token max-h-48 overflow-y-auto custom-scrollbar space-y-1">
                  {fetchedMutedUsers.length === 0 ? (
                    <p className="text-center text-muted-token text-sm py-4">
                      {t('noMutedAccounts')}
                    </p>
                  ) : (
                    fetchedMutedUsers.filter(Boolean).map((username, idx) => (
                      <div
                        key={`muted-user-${username}-${idx}`}
                        className="flex items-center justify-between group py-1.5 px-2 hover:surface-sidebar rounded border-b border-subtle-token last:border-0 text-sm"
                      >
                        <span className="font-bold text-muted-token">
                          @{username}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            if (onMuteUser) {
                              await onMuteUser(username, false);
                              setFetchedMutedUsers((prev) =>
                                prev.filter((u) => u !== username),
                              );
                            }
                          }}
                          className="px-3 py-1 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded text-xs font-bold transition-all border border-red-500/20 cursor-pointer"
                        >
                          {t('unmute')}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <UserFilterListColumn
          variant="whitelist"
          list={config.whiteList}
          onImport={(parsed) =>
            setConfig((c) => ({
              ...c,
              whiteList: Array.from(new Set([...c.whiteList, ...parsed])),
              blackList: c.blackList.filter((u) => !parsed.includes(u)),
            }))
          }
          onAddItems={(items) =>
            setConfig((c) => ({
              ...c,
              whiteList: Array.from(new Set([...c.whiteList, ...items])),
              blackList: c.blackList.filter((u) => !items.includes(u)),
            }))
          }
          onRemoveItem={(username) =>
            setConfig((c) => ({
              ...c,
              whiteList: c.whiteList.filter((u) => u !== username),
            }))
          }
          t={t}
        />

        <UserFilterListColumn
          variant="blacklist"
          list={config.blackList}
          onImport={(parsed) =>
            setConfig((c) => {
              const next = {
                ...c,
                blackList: Array.from(new Set([...c.blackList, ...parsed])),
                whiteList: c.whiteList.filter((u) => !parsed.includes(u)),
              };
              onRefilterAll?.(next);
              return next;
            })
          }
          onAddItems={(items) =>
            setConfig((c) => {
              const next = {
                ...c,
                blackList: Array.from(new Set([...c.blackList, ...items])),
                whiteList: c.whiteList.filter((u) => !items.includes(u)),
              };
              onRefilterAll?.(next);
              return next;
            })
          }
          onRemoveItem={(username) =>
            setConfig((c) => {
              const next = {
                ...c,
                blackList: c.blackList.filter((u) => u !== username),
              };
              onRefilterAll?.(next);
              return next;
            })
          }
          t={t}
        />
      </div>
    </section>
  );
};
