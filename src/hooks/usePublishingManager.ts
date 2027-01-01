import { useState, useCallback } from 'react';
import { Draft, AuthType } from '../types';
import { TranslationKey } from '../locales';
import { SecurityService } from '../services/securityService';
import { sanitizeImageFilename } from '../utils/steemImagePrediction';
import {
  estimateAccountRcPreflight,
  formatRecoveryDuration,
} from '../services/steem/rcService';
import { inspectPostPreflight } from '../services/steem/postInspectorService';

export interface UsePublishingManagerOptions {
  syncWysiwygToContentIfVisual: () => string;
  t: (key: TranslationKey) => string;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  drafts: Draft[];
  setDrafts: React.Dispatch<React.SetStateAction<Draft[]>>;
  splitWords: number;
  pubTags: string;
  pubTitle: string;
  removeTitleLine: boolean;
  isEditingPost?: boolean;
  editingPermlink?: string | null;
  setEditingPermlink?: (permlink: string | null) => void;
  editingOriginalTitle?: string | null;
  setEditingOriginalTitle?: (title: string | null) => void;
  allowTitleChangeInEdit?: boolean;
  setIsPubTitleManuallyEdited?: (val: boolean) => void;
  setAllowTitleChangeInEdit?: (val: boolean) => void;
  authType: AuthType;
  selectedVaultUser: string;
  username: string;
  rewardType: 'SP' | '50' | '0';
  beneficiaries: any[];
  vaultPin?: string;
  initVault?: () => Promise<void>;
  promptDialog?: (message: string, defaultValue?: string, title?: string, inputType?: 'text' | 'password') => Promise<string | null>;
  performBroadcast: (
    activeUser: string,
    title: string,
    content: string,
    tags: string,
    authType: AuthType,
    rewardType?: 'SP' | '50' | '0',
    beneficiaries?: { account: string; weight: number }[],
    customPermlink?: string
  ) => Promise<any>;
  processContentForSteem: (content: string) => string;
  addToQueue: (
    content: string,
    overrides?: {
      scheduledAt?: number | null;
      scheduledTime?: string;
      scheduleReason?: 'manual' | 'rc_recovery';
      skipCloseModal?: boolean;
      suppressToast?: boolean;
      titleOverride?: string;
      bodyOverride?: string;
    }
  ) => any;
  saveDraftHook: (content: string, status: 'working' | 'ready', notify: any, t: any) => void;
  setActiveModal: (modal: string | null) => void;
  setPubLog: (log: { msg: string; type: 'success' | 'error' | 'loading' | null }) => void;
}

export function extractMentionsFromContent(text: string): string[] {
  const cleanText = text
    .replace(/\[.*?\]\(.*?\)/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[a-z0-9.-]+\/[a-z0-9.-]+/gi, ' ');

  const matches = cleanText.match(/@([a-z0-9.-]+)/gi);
  if (!matches) return [];

  return Array.from(new Set(matches.map(m => m.substring(1).toLowerCase())))
    .filter(m => /^[a-z0-9][a-z0-9.-]*[a-z0-9]$/.test(m))
    .filter(m => !m.includes('.') || m.split('.').every(p => p.length >= 1));
}

export function usePublishingManager(options: UsePublishingManagerOptions) {
  const {
    syncWysiwygToContentIfVisual,
    t,
    notify,
    drafts,
    setDrafts,
    splitWords,
    pubTags,
    pubTitle,
    removeTitleLine,
    isEditingPost,
    editingPermlink,
    setEditingPermlink,
    editingOriginalTitle,
    setEditingOriginalTitle,
    allowTitleChangeInEdit,
    setIsPubTitleManuallyEdited,
    setAllowTitleChangeInEdit,
    authType,
    selectedVaultUser,
    username,
    rewardType,
    beneficiaries,
    vaultPin,
    initVault,
    promptDialog,
    performBroadcast,
    processContentForSteem,
    addToQueue,
    saveDraftHook,
    setActiveModal,
    setPubLog,
  } = options;

  const extractMentions = extractMentionsFromContent;

  const sanitizeFilename = (name: string): string => sanitizeImageFilename(name);

  const handleSplitPost = useCallback(() => {
    const currentMarkdown = syncWysiwygToContentIfVisual();
    if (!currentMarkdown.trim()) return;
    
    const lines = currentMarkdown.split('\n');
    const originalTitle = lines[0].replace(/[#*`]/g, '').trim() || t('untitled');
    const bodyLines = lines.slice(1);
    const bodyText = bodyLines.join('\n').trim();
    
    if (!bodyText) {
      notify(t('fillRequired'), 'error');
      return;
    }

    const tokens = bodyText.match(/\S+|\s+/g) || [];
    const targetWordsPerPart = splitWords || 300;
    const parts: string[] = [];
    
    let currentPartStr = '';
    let currentPartWordCount = 0;
    
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      currentPartStr += token;
      if (/\S+/.test(token)) {
        currentPartWordCount++;
      }
      
      let isBreak = false;
      if (currentPartWordCount >= targetWordsPerPart) {
         if (token.includes('\n\n') || token.includes('\n') || currentPartWordCount >= targetWordsPerPart + 50) {
            isBreak = true;
         }
      }
      
      if (isBreak) {
         parts.push(currentPartStr.trim());
         currentPartStr = '';
         currentPartWordCount = 0;
      }
    }
    
    if (currentPartStr.trim().length > 0) {
      if (parts.length > 0 && currentPartWordCount < 50) {
        parts[parts.length - 1] += '\n\n' + currentPartStr.trim();
      } else {
        parts.push(currentPartStr.trim());
      }
    }

    const STORAGE_KEY_DRAFTS = 'steem_drafts_v1';
    const newDrafts: Draft[] = parts.map((partContent, index) => ({
      id: (Date.now() + index).toString(),
      title: `${originalTitle} №${index + 1}`,
      body: `# ${originalTitle} №${index + 1}\n\n${partContent}`,
      date: new Date().toLocaleString(),
      status: 'working',
      tags: pubTags
    }));

    const updatedDrafts = [...newDrafts, ...drafts];
    setDrafts(updatedDrafts);
    localStorage.setItem(STORAGE_KEY_DRAFTS, JSON.stringify(updatedDrafts));
    notify(t('splitSuccess').replace('{count}', parts.length.toString()), 'success');
    setActiveModal(null);
  }, [syncWysiwygToContentIfVisual, t, notify, splitWords, pubTags, drafts, setDrafts, setActiveModal]);

  const handlePublish = useCallback(async () => {
    const currentMarkdown = syncWysiwygToContentIfVisual();
    const lines = currentMarkdown.split('\n');
    const firstLine = lines[0].trim();
    const hasLockedOriginalTitle = Boolean(
      isEditingPost &&
      !allowTitleChangeInEdit &&
      editingOriginalTitle != null &&
      editingOriginalTitle.trim() !== ''
    );
    let finalTitle = hasLockedOriginalTitle ? (editingOriginalTitle as string) : pubTitle;
    let actualContent = currentMarkdown;

    if (!finalTitle) {
      finalTitle = firstLine.replace(/[#*`]/g, '').trim().substring(0, 100);
    }
    
    if (removeTitleLine && !isEditingPost) {
      actualContent = lines.slice(1).join('\n').trim();
    }

    const processedContent = processContentForSteem(actualContent);
    const activeUser = authType === 'VAULT' ? selectedVaultUser : username;

    if (!activeUser || !finalTitle || !pubTags) {
      setPubLog({ msg: t('fillRequired'), type: 'error' });
      return;
    }

    // Preflight Inspector Gate (blocks invalid tags, empty body, or broken link syntax)
    const preflight = inspectPostPreflight({
      title: finalTitle,
      body: processedContent,
      tags: pubTags,
    });
    if (preflight.hasBlockingErrors) {
      if (!preflight.tagValidation.valid) {
        const badTags = Array.from(new Set([...preflight.tagValidation.invalidTags, ...preflight.tagValidation.uppercaseTags]));
        const errMsg = preflight.tagValidation.tooManyTags
          ? t('preflightTagsTooMany').replace('{count}', String(preflight.tagValidation.tags.length))
          : preflight.tagValidation.missingTags
            ? t('preflightTagsMissing')
            : t('preflightTagsInvalid').replace('{tags}', badTags.join(', '));
        setPubLog({ msg: errMsg, type: 'error' });
        return;
      }
      if (preflight.invalidLinks.length > 0) {
        setPubLog({
          msg: t('preflightInvalidLinks').replace('{count}', String(preflight.invalidLinks.length)),
          type: 'error',
        });
        return;
      }
      setPubLog({ msg: t('fillRequired'), type: 'error' });
      return;
    }

    // Resource Credits Preflight Check
    const rcEstimate = await estimateAccountRcPreflight({
      account: activeUser,
      body: processedContent,
      title: finalTitle,
      tags: pubTags,
      kind: 'post',
    });
    if (rcEstimate && !rcEstimate.hasEnoughRc) {
      const waitText = formatRecoveryDuration(rcEstimate.secondsToRecover, {
        d: t('scheduleDaysShort'),
        h: t('scheduleHoursShort'),
        m: t('scheduleMinsShort'),
      });
      if (!rcEstimate.exceedsMaxRc && rcEstimate.secondsToRecover > 0) {
        const scheduledAt = Date.now() + rcEstimate.secondsToRecover * 1000;
        addToQueue(currentMarkdown, {
          scheduledAt,
          scheduledTime: rcEstimate.recoveryDateTimeLocal,
          scheduleReason: 'rc_recovery',
          skipCloseModal: true,
          suppressToast: true,
          titleOverride: finalTitle,
          bodyOverride: processedContent,
        });
        const msg = t('rcAutoQueuedNotify').replace('{time}', waitText);
        setPubLog({ msg, type: 'success' });
        notify(msg, 'success');
        setTimeout(() => {
          setActiveModal(null);
          setPubLog({ msg: '', type: null });
        }, 1800);
        return;
      }
      setPubLog({
        msg: rcEstimate.exceedsMaxRc
          ? t('rcExceedsMaxCap')
          : t('rcRecoveryHint')
              .replace('{current}', rcEstimate.currentRcPct.toFixed(1))
              .replace('{cost}', rcEstimate.estimatedCostPct.toFixed(1))
              .replace('{time}', waitText),
        type: 'error',
      });
      return;
    }

    // Pre-validate and unlock vault prior to setting loading state to avoid stuck spinners
    if (authType === 'VAULT' && SecurityService.isLocked()) {
      let pin = vaultPin?.trim() || '';
      if (!pin && promptDialog) {
        pin = (await promptDialog(t('enterPin'), '', undefined, 'password')) || '';
      }
      if (!pin) {
        setPubLog({ msg: t('pinRequired'), type: 'error' });
        return;
      }
      try {
        await SecurityService.unlock(pin);
        if (initVault) await initVault();
      } catch (e: any) {
        setPubLog({ msg: `❌ ${e.message || t('pinError')}`, type: 'error' });
        return;
      }
    }

    setPubLog({ msg: t('publishing'), type: 'loading' });
    
    try {
      await performBroadcast(activeUser, finalTitle, processedContent, pubTags, authType, rewardType, beneficiaries, editingPermlink || undefined);
      setPubLog({ msg: t('publishedSuccess'), type: 'success' });
      if (setEditingPermlink) {
        setEditingPermlink(null);
      }
      setEditingOriginalTitle?.(null);
      setIsPubTitleManuallyEdited?.(false);
      setAllowTitleChangeInEdit?.(false);
      if (isEditingPost) {
        notify(t('editModeExitedNotify'), 'success');
      }
      setTimeout(() => {
        setActiveModal(null);
        setPubLog({ msg: '', type: null });
      }, 2000);
    } catch (err: any) {
      setPubLog({ msg: `❌ ${t('error')}: ${err.message}`, type: 'error' });
    }
  }, [
    syncWysiwygToContentIfVisual,
    pubTitle,
    removeTitleLine,
    isEditingPost,
    editingPermlink,
    setEditingPermlink,
    editingOriginalTitle,
    setEditingOriginalTitle,
    allowTitleChangeInEdit,
    setIsPubTitleManuallyEdited,
    setAllowTitleChangeInEdit,
    notify,
    processContentForSteem,
    authType,
    selectedVaultUser,
    username,
    pubTags,
    setPubLog,
    t,
    performBroadcast,
    rewardType,
    beneficiaries,
    setActiveModal,
    vaultPin,
    initVault,
    promptDialog,
    addToQueue,
  ]);

  const handleAddToQueue = useCallback(() => {
    const currentMarkdown = syncWysiwygToContentIfVisual();
    addToQueue(currentMarkdown);
  }, [syncWysiwygToContentIfVisual, addToQueue]);

  return {
    extractMentions,
    sanitizeFilename,
    handleSplitPost,
    handlePublish,
    handleAddToQueue,
  };
}
