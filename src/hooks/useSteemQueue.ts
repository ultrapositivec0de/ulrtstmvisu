import { useState, useCallback, useEffect, Dispatch, SetStateAction } from 'react';
import { QueueItem, AuthType, Beneficiary } from '../types';
import { SecurityService } from '../services/securityService';
import { getClientAsync, verifyPostOnChain } from '../lib/steem';
import { sanitizeContentImageUrls } from '../services/imageCacheDb';
import {
  buildQueuePermlink,
  deleteQueueItemFromDb,
  loadAndMigrateQueueItems,
  normalizeQueueItem,
  parseScheduledTimestamp,
  putQueueItem,
  saveAllQueueItems,
} from '../services/queue/queueDbService';
import { useQueueScheduler } from './useQueueScheduler';

export const STORAGE_KEY_QUEUE = 'steem_queue_v2';

export const processContentForSteem = (raw: string) => {
  return sanitizeContentImageUrls(raw);
};

export const createPermlinkUA = (title: string): string => buildQueuePermlink(title);

export interface AddToQueueOverrides {
  scheduledAt?: number | null;
  scheduledTime?: string;
  scheduleReason?: 'manual' | 'rc_recovery';
  skipCloseModal?: boolean;
  suppressToast?: boolean;
  titleOverride?: string;
  bodyOverride?: string;
}

export interface SteemQueueConfig {
  appAgent: string;
  t: (key: any) => string;
  promptDialog: (message: string, defaultValue?: string, title?: string, inputType?: 'text' | 'password') => Promise<string | null>;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  vaultPin: string;
  isUnlocked?: boolean;
  initVault: () => Promise<void>;
  setActiveModal: (modal: string | null) => void;
  setPubLog: Dispatch<SetStateAction<{ msg: string; type: 'success' | 'error' | 'loading' | null }>>;
  removeTitleLine: boolean;
  pubTitle: string;
  pubTags: string;
  rewardType?: 'SP' | '50' | '0';
  beneficiaries?: Beneficiary[];
  authType: AuthType | 'VAULT';
  username: string;
  selectedVaultUser: string;
  editingPermlink?: string | null;
  setEditingPermlink?: (permlink: string | null) => void;
  editingOriginalTitle?: string | null;
  allowTitleChangeInEdit?: boolean;
  onExitEditMode?: () => void;
}

export function useSteemQueue(config: SteemQueueConfig) {
  const [queue, setQueueState] = useState<QueueItem[]>([]);
  const [isQueueLoaded, setIsQueueLoaded] = useState(false);
  const [scheduledTime, setScheduledTime] = useState('');
  const [scheduleReason, setScheduleReason] = useState<'manual' | 'rc_recovery'>('manual');

  useEffect(() => {
    let active = true;
    loadAndMigrateQueueItems()
      .then((items) => {
        if (active) {
          setQueueState(items);
          setIsQueueLoaded(true);
        }
      })
      .catch(() => {
        if (active) setIsQueueLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setQueue = useCallback<Dispatch<SetStateAction<QueueItem[]>>>((updater) => {
    setQueueState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      const normalized = next.map((item) => normalizeQueueItem(item));
      void saveAllQueueItems(normalized);
      return normalized;
    });
  }, []);

  const performBroadcast = useCallback(async (
    author: string,
    title: string,
    body: string,
    tags: string,
    auth: AuthType,
    rewardType: 'SP' | '50' | '0' = '50',
    beneficiaries: { account: string; weight: number }[] = [],
    customPermlink?: string
  ) => {
    const finalBody = processContentForSteem(body);
    const tagsArray = tags.split(' ').map((t) => t.trim()).filter(Boolean);
    const parentPermlink = tagsArray[0] || 'blog';
    const permlink = customPermlink?.trim() || createPermlinkUA(title);

    const meta = JSON.stringify({
      tags: tagsArray,
      app: config.appAgent,
      format: 'markdown',
    });

    const options = {
      allow_curation_rewards: true,
      allow_votes: true,
      author,
      permlink,
      max_accepted_payout: rewardType === '0' ? '0.000 SBD' : '1000000.000 SBD',
      percent_steem_dollars: rewardType === 'SP' ? 0 : 10000,
      extensions:
        beneficiaries.length > 0
          ? [
              [
                0,
                {
                  beneficiaries: [...beneficiaries]
                    .sort((a, b) => a.account.localeCompare(b.account))
                    .map((b) => ({
                      account: b.account,
                      weight: Math.floor(b.weight * 100),
                    })),
                },
              ],
            ]
          : [],
    };

    const client = await getClientAsync();
    if (!client) throw new Error('Steem client failed to initialize.');

    if (auth === 'KEYCHAIN') {
      return new Promise((resolve, reject) => {
        // @ts-ignore
        if (!window.steem_keychain) return reject(new Error(config.t('noKeychain')));
        const timeoutId = setTimeout(async () => {
          const isPublished = await verifyPostOnChain(author, permlink, 3, 1200, finalBody);
          if (isPublished) {
            resolve({ success: true, verifiedOnChain: true });
          } else {
            reject(new Error('Keychain request timed out (60s). Please check Keychain extension.'));
          }
        }, 60000);
        // @ts-ignore
        window.steem_keychain.requestPost(
          author,
          title,
          finalBody,
          parentPermlink,
          '',
          meta,
          permlink,
          JSON.stringify(options),
          async (res: any) => {
            clearTimeout(timeoutId);
            if (res.success) resolve(res);
            else {
              const isPublished = await verifyPostOnChain(author, permlink, 2, 1000, finalBody);
              if (isPublished) {
                resolve({ success: true, verifiedOnChain: true, message: res.message });
              } else {
                reject(new Error(res.message));
              }
            }
          }
        );
      });
    } else {
      if (SecurityService.isLocked()) {
        let unlocked = false;
        let pinErrorMsg = '';
        let pinToTry = config.vaultPin;
        while (!unlocked) {
          const pin =
            pinToTry ||
            (await config.promptDialog(
              pinErrorMsg ? `${config.t('pinError')} (${pinErrorMsg}). ${config.t('enterPin')}` : config.t('enterPin'),
              '',
              undefined,
              'password'
            ));
          pinToTry = '';
          if (!pin) throw new Error(config.t('pinRequired'));
          try {
            await SecurityService.unlock(pin);
            await config.initVault();
            unlocked = true;
          } catch (e: any) {
            pinErrorMsg = e.message || 'Incorrect PIN';
            config.notify(`❌ ${pinErrorMsg}`, 'error');
          }
        }
      }
      const comment = {
        author,
        title,
        body: finalBody,
        parent_author: '',
        parent_permlink: parentPermlink,
        permlink,
        json_metadata: meta,
      };
      return SecurityService.broadcastPost(client, comment, author, options);
    }
  }, [config]);

  const executePublishQueueItem = useCallback(
    async (item: QueueItem, options?: { silent?: boolean }) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (!options?.silent) {
          config.setPubLog({ msg: config.t('modalLoadErrorOffline'), type: 'error' });
        }
        return;
      }

      const publishingItem: QueueItem = {
        ...item,
        status: 'publishing',
        updatedAt: Date.now(),
      };
      setQueueState((prev) => prev.map((i) => (i.id === item.id ? publishingItem : i)));
      await putQueueItem(publishingItem);

      if (!options?.silent) {
        config.setPubLog({ msg: `${config.t('publishing')} ${item.title}...`, type: 'loading' });
      }

      try {
        const author = item.account || (item.authType === 'VAULT' ? item.selectedVaultUser : item.username);
        const permlinkToUse = item.editingPermlink || item.permlink || undefined;
        await performBroadcast(
          author,
          item.title,
          item.body,
          item.tags,
          item.authType,
          item.rewardType || '50',
          item.beneficiaries || [],
          permlinkToUse
        );

        const publishedItem: QueueItem = {
          ...publishingItem,
          status: 'published',
          lastError: undefined,
          error: undefined,
          updatedAt: Date.now(),
        };
        setQueueState((prev) => prev.map((i) => (i.id === item.id ? publishedItem : i)));
        await putQueueItem(publishedItem);

        if (options?.silent) {
          config.notify(`${config.t('queueAutoPublishedNotify')}: ${item.title}`, 'success');
        } else {
          config.setPubLog({ msg: config.t('publishedSuccess'), type: 'success' });
        }
      } catch (err: any) {
        const errMsg = err?.message || 'Broadcast failed';
        const failedItem: QueueItem = {
          ...publishingItem,
          status: 'failed',
          retryCount: (item.retryCount ?? 0) + 1,
          lastError: errMsg,
          error: errMsg,
          updatedAt: Date.now(),
        };
        setQueueState((prev) => prev.map((i) => (i.id === item.id ? failedItem : i)));
        await putQueueItem(failedItem);

        if (options?.silent) {
          config.notify(`${config.t('queueAutoFailedNotify')}: ${item.title} (${errMsg})`, 'error');
        } else {
          config.setPubLog({ msg: `❌ ${config.t('error')}: ${errMsg}`, type: 'error' });
        }
      }
    },
    [performBroadcast, config]
  );

  const publishFromQueue = useCallback(
    async (id: string) => {
      const item = queue.find((i) => i.id === id);
      if (!item) return;
      await executePublishQueueItem(item, { silent: false });
    },
    [queue, executePublishQueueItem]
  );

  const rescheduleQueueItem = useCallback(
    async (
      id: string,
      nextScheduledAt: number | null,
      reason: 'manual' | 'rc_recovery' = 'manual',
      note?: string
    ) => {
      let updatedTarget: QueueItem | null = null;
      setQueueState((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          updatedTarget = {
            ...item,
            scheduledAt: nextScheduledAt,
            scheduledTime: nextScheduledAt ? new Date(nextScheduledAt).toISOString() : '',
            scheduleReason: reason,
            status: 'pending',
            lastError: note ?? item.lastError,
            error: note ?? item.error,
            updatedAt: Date.now(),
          };
          return updatedTarget;
        })
      );
      if (updatedTarget) {
        await putQueueItem(updatedTarget);
      }
    },
    []
  );

  const removeFromQueue = useCallback(async (id: string) => {
    setQueueState((prev) => prev.filter((i) => i.id !== id));
    await deleteQueueItemFromDb(id);
  }, []);

  const addToQueue = useCallback(
    (currentMarkdown: string, overrides?: AddToQueueOverrides) => {
      const activeUser = config.authType === 'VAULT' ? config.selectedVaultUser : config.username;
      const hasLockedOriginalTitle = Boolean(
        config.editingPermlink &&
          !config.allowTitleChangeInEdit &&
          config.editingOriginalTitle != null &&
          config.editingOriginalTitle.trim() !== ''
      );
      const effectiveTitle =
        overrides?.titleOverride ??
        (hasLockedOriginalTitle ? (config.editingOriginalTitle as string) : config.pubTitle);

      if (!activeUser || !effectiveTitle || !config.pubTags) {
        config.setPubLog({ msg: config.t('fillRequired'), type: 'error' });
        return null;
      }

      let actualContent = overrides?.bodyOverride ?? currentMarkdown;
      if (!overrides?.bodyOverride && config.removeTitleLine && !config.editingPermlink) {
        const lines = currentMarkdown.split('\n');
        actualContent = lines.slice(1).join('\n').trim();
      }
      const processedContent = processContentForSteem(actualContent);

      const effectiveScheduledTime = overrides?.scheduledTime ?? scheduledTime;
      const effectiveScheduledAt =
        overrides?.scheduledAt !== undefined
          ? overrides.scheduledAt
          : parseScheduledTimestamp(effectiveScheduledTime);
      const effectiveReason = overrides?.scheduleReason ?? scheduleReason;
      const now = Date.now();

      // Deduplicate identical pending entry if auto-queuing
      const existingPending = queue.find(
        (q) =>
          q.status === 'pending' &&
          q.title === effectiveTitle &&
          q.account === activeUser &&
          q.body === processedContent
      );
      if (existingPending && overrides?.scheduleReason === 'rc_recovery') {
        void rescheduleQueueItem(existingPending.id, effectiveScheduledAt, 'rc_recovery');
        return existingPending;
      }

      const newItem = normalizeQueueItem({
        id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
        account: activeUser,
        title: effectiveTitle,
        body: processedContent,
        tags: config.pubTags,
        permlink: buildQueuePermlink(effectiveTitle, config.editingPermlink),
        beneficiaries: Array.isArray(config.beneficiaries) ? config.beneficiaries : [],
        rewardType: config.rewardType || '50',
        authType: config.authType === 'VAULT' ? 'VAULT' : 'KEYCHAIN',
        username: config.username,
        selectedVaultUser: config.selectedVaultUser,
        scheduledAt: effectiveScheduledAt,
        scheduledTime: effectiveScheduledTime || (effectiveScheduledAt ? new Date(effectiveScheduledAt).toISOString() : ''),
        scheduleReason: effectiveReason,
        status: 'pending',
        retryCount: 0,
        editingPermlink: config.editingPermlink ?? null,
        createdAt: now,
        updatedAt: now,
      });

      setQueueState((prev) => [newItem, ...prev]);
      void putQueueItem(newItem);

      if (config.editingPermlink) {
        config.setEditingPermlink?.(null);
        config.onExitEditMode?.();
        config.notify(config.t('editModeExitedNotify'), 'success');
      }

      setScheduleReason('manual');
      if (!overrides?.suppressToast) {
        config.setPubLog({ msg: config.t('queueAddedNotify'), type: 'success' });
      }
      if (!overrides?.skipCloseModal) {
        setTimeout(() => config.setActiveModal(null), 1000);
      }
      return newItem;
    },
    [queue, scheduledTime, scheduleReason, config, rescheduleQueueItem]
  );

  const { awaitingVaultIds } = useQueueScheduler({
    queue,
    isLoaded: isQueueLoaded,
    isUnlocked: Boolean(config.isUnlocked),
    publishItem: executePublishQueueItem,
    rescheduleItem: async (id, nextTime, reason, note) => {
      await rescheduleQueueItem(id, nextTime, reason, note);
    },
    notify: config.notify,
    t: config.t,
  });

  return {
    queue,
    setQueue,
    scheduledTime,
    setScheduledTime,
    scheduleReason,
    setScheduleReason,
    awaitingVaultIds,
    performBroadcast,
    publishFromQueue,
    addToQueue,
    removeFromQueue,
    rescheduleQueueItem,
  };
}
