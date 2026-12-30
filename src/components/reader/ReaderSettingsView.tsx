import React, { useState, useRef, useMemo } from 'react';
import { Settings } from 'lucide-react';
import { motion } from 'motion/react';
import { ReaderConfig } from '../../types';
import { useReaderStore } from '../../store/readerStore';
import { useTranslation } from '../../hooks/useTranslation';
import { useReaderActionsContext } from '../../context/readerActionsContextCore';
import { parseTagsInput } from '../../hooks/reader/useReaderFeedData';
import { ReaderSettingsScopeAndUiSection } from './settings/ReaderSettingsScopeAndUiSection';
import { ReaderSettingsAccountListsSection } from './settings/ReaderSettingsAccountListsSection';
import { ReaderSettingsExitBar } from './settings/ReaderSettingsExitBar';

function cloneSnapshotConfig(cfg: ReaderConfig): ReaderConfig {
  return {
    ...cfg,
    whiteList: [...(cfg.whiteList || [])],
    blackList: [...(cfg.blackList || [])],
    tags: [...(cfg.tags || [])],
    favoriteTags: [...(cfg.favoriteTags || [])],
  };
}

function sameList(a: string[] = [], b: string[] = []): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((item) => setA.has(item));
}

export const ReaderSettingsView: React.FC = React.memo(() => {
  const { t } = useTranslation();
  const config = useReaderStore((s) => s.config);
  const setConfig = useReaderStore((s) => s.setConfig);
  const setViewMode = useReaderStore((s) => s.setViewMode);
  const searchTag = useReaderStore((s) => s.searchTag);
  const setSearchTag = useReaderStore((s) => s.setSearchTag);
  const showMutedManager = useReaderStore((s) => s.showMutedManager);
  const setShowMutedManager = useReaderStore((s) => s.setShowMutedManager);
  const loadingMutedManager = useReaderStore((s) => s.loadingMutedManager);
  const setLoadingMutedManager = useReaderStore((s) => s.setLoadingMutedManager);
  const fetchedMutedUsers = useReaderStore((s) => s.fetchedMutedUsers);
  const setFetchedMutedUsers = useReaderStore((s) => s.setFetchedMutedUsers);

  const { currentUser, onMuteUser, feedHook, refilterAll } = useReaderActionsContext();
  const { hasInitiatedFeed, posts, fetchPosts, resetActiveFeedTag } = feedHook;
  const postsCount = posts.length;

  const initialConfigRef = useRef<ReaderConfig>(cloneSnapshotConfig(config));
  const initialSearchTagRef = useRef<string>(searchTag);
  const [targetExitTag, setTargetExitTag] = useState<string>(searchTag);

  const normalizedFavTags = useMemo(
    () => parseTagsInput((config.favoriteTags || []).join(' ')),
    [config.favoriteTags],
  );
  const favCoreJoined = useMemo(() => normalizedFavTags.join(' '), [normalizedFavTags]);

  const exitPlan = useMemo(() => {
    const init = initialConfigRef.current;
    const initTagsNorm = parseTagsInput(initialSearchTagRef.current).join(' ');
    const targetTagsNorm = parseTagsInput(targetExitTag).join(' ');

    const targetTagChanged = initTagsNorm !== targetTagsNorm;
    const willResetToEmpty = targetTagChanged && targetTagsNorm === '' && !config.loadFeedWithoutTag;

    const whitelistChanged = !sameList(init.whiteList, config.whiteList);
    const blacklistChanged = !sameList(init.blackList, config.blackList);
    const onlyWhitelistChanged = Boolean(init.onlyWhitelist) !== Boolean(config.onlyWhitelist);
    const excludeMutedChanged = Boolean(init.excludeMuted) !== Boolean(config.excludeMuted);
    const limitPerUserChanged = init.limitPerUser !== config.limitPerUser;

    const filterChanged =
      whitelistChanged ||
      blacklistChanged ||
      onlyWhitelistChanged ||
      excludeMutedChanged ||
      limitPerUserChanged;

    const whiteAdded = (config.whiteList || []).some((u) => !(init.whiteList || []).includes(u));
    const blackRemoved = (config.blackList || []).some((u) => !(config.blackList || []).includes(u));
    const filterRelaxed =
      (Boolean(init.onlyWhitelist) && !config.onlyWhitelist) ||
      (Boolean(init.excludeMuted) && !config.excludeMuted) ||
      blackRemoved ||
      (Boolean(config.onlyWhitelist) && whiteAdded) ||
      config.limitPerUser > init.limitPerUser;

    const daysIncreased = config.daysLimit > init.daysLimit;
    const daysDecreased = config.daysLimit < init.daysLimit;
    const loadWithoutTagEnabled = !init.loadFeedWithoutTag && Boolean(config.loadFeedWithoutTag);

    const needsNetworkFetch = willResetToEmpty
      ? false
      : Boolean(
          targetTagChanged ||
            daysIncreased ||
            (loadWithoutTagEnabled && targetTagsNorm === '' && postsCount === 0) ||
            (filterRelaxed && hasInitiatedFeed),
        );

    return {
      filterChanged,
      filterRelaxed,
      daysIncreased,
      daysDecreased,
      targetTagChanged,
      targetTagsNorm,
      willResetToEmpty,
      needsNetworkFetch,
    };
  }, [config, targetExitTag, hasInitiatedFeed, postsCount]);

  const handleApplyAndExit = () => {
    if (exitPlan.filterChanged || exitPlan.daysDecreased) {
      refilterAll(config);
    }

    if (exitPlan.willResetToEmpty) {
      resetActiveFeedTag();
      setViewMode('feed');
      return;
    }

    if (exitPlan.targetTagChanged) {
      setSearchTag(exitPlan.targetTagsNorm);
    }

    if (exitPlan.needsNetworkFetch) {
      fetchPosts(exitPlan.targetTagsNorm, {
        forceRefresh: exitPlan.daysIncreased || exitPlan.filterRelaxed,
      });
    }

    setViewMode('feed');
  };

  const exitHintText = exitPlan.needsNetworkFetch
    ? t('settingsExitNetworkHint')
    : exitPlan.filterChanged || exitPlan.daysDecreased
      ? t('settingsExitLocalFilterHint')
      : t('settingsExitNoReloadHint');

  return (
    <motion.div
      key="reader-view-settings"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="surface-sidebar border border-token rounded-2xl overflow-hidden flex flex-col shadow-2xl"
    >
      <div className="p-4 border-b border-token flex items-center justify-between">
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Settings size={24} className="text-cyan-400" />
          {t('readerSettings')}
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 custom-scrollbar">
        <ReaderSettingsScopeAndUiSection config={config} setConfig={setConfig} t={t} />
        <ReaderSettingsAccountListsSection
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
          onRefilterAll={refilterAll}
          t={t}
        />
      </div>

      <ReaderSettingsExitBar
        targetExitTag={targetExitTag}
        setTargetExitTag={setTargetExitTag}
        normalizedFavTags={normalizedFavTags}
        favCoreJoined={favCoreJoined}
        exitHintText={exitHintText}
        onApplyAndExit={handleApplyAndExit}
        t={t}
      />
    </motion.div>
  );
});

ReaderSettingsView.displayName = 'ReaderSettingsView';
