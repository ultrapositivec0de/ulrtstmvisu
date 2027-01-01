import { useEffect, useRef, useState } from 'react';
import { QueueItem } from '../types';
import { SecurityService } from '../services/securityService';
import {
  estimateAccountRcPreflight,
  formatRecoveryDuration,
} from '../services/steem/rcService';

const SCHEDULER_INTERVAL_MS = 30_000;
const MAX_AUTO_RETRIES = 3;

export interface UseQueueSchedulerOptions {
  queue: QueueItem[];
  isLoaded: boolean;
  isUnlocked: boolean;
  publishItem: (item: QueueItem, options?: { silent?: boolean }) => Promise<void>;
  rescheduleItem: (id: string, nextScheduledAt: number, reason: 'manual' | 'rc_recovery', note?: string) => Promise<void>;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: any) => string;
}

export function useQueueScheduler({
  queue,
  isLoaded,
  isUnlocked,
  publishItem,
  rescheduleItem,
  notify,
  t,
}: UseQueueSchedulerOptions) {
  const [awaitingVaultIds, setAwaitingVaultIds] = useState<string[]>([]);
  const isProcessingRef = useRef(false);
  const notifiedWaitingIdsRef = useRef<Set<string>>(new Set());
  const latestRef = useRef({ queue, isLoaded, isUnlocked, publishItem, rescheduleItem, notify, t });

  latestRef.current = { queue, isLoaded, isUnlocked, publishItem, rescheduleItem, notify, t };

  useEffect(() => {
    if (!isLoaded) return;

    const runSchedulerTick = async () => {
      if (isProcessingRef.current) return;
      const state = latestRef.current;
      const now = Date.now();

      const dueItems = state.queue.filter(
        (item) =>
          item.status === 'pending' &&
          typeof item.scheduledAt === 'number' &&
          item.scheduledAt > 0 &&
          item.scheduledAt <= now &&
          (item.retryCount ?? 0) < MAX_AUTO_RETRIES
      );

      if (dueItems.length === 0) {
        setAwaitingVaultIds([]);
        return;
      }

      const waitingVault: string[] = [];
      const runnableItems: QueueItem[] = [];

      for (const item of dueItems) {
        if (item.authType === 'VAULT' && SecurityService.isLocked()) {
          waitingVault.push(item.id);
        } else {
          runnableItems.push(item);
        }
      }

      setAwaitingVaultIds(waitingVault);

      const newlyWaiting = waitingVault.filter((id) => !notifiedWaitingIdsRef.current.has(id));
      if (newlyWaiting.length > 0) {
        newlyWaiting.forEach((id) => notifiedWaitingIdsRef.current.add(id));
        state.notify(
          state.t('queueAwaitingVaultNotify').replace('{count}', String(waitingVault.length)),
          'error'
        );
      }
      // Clean resolved waiting notifications
      for (const id of Array.from(notifiedWaitingIdsRef.current)) {
        if (!waitingVault.includes(id)) {
          notifiedWaitingIdsRef.current.delete(id);
        }
      }

      if (runnableItems.length === 0) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

      isProcessingRef.current = true;
      try {
        for (const item of runnableItems) {
          if (item.authType === 'KEYCHAIN' && !(typeof window !== 'undefined' && (window as any).steem_keychain)) {
            continue;
          }

          const author = item.account || (item.authType === 'VAULT' ? item.selectedVaultUser : item.username);
          if (!author) continue;

          const rcEstimate = await estimateAccountRcPreflight({
            account: author,
            body: item.body,
            title: item.title,
            tags: item.tags,
            kind: 'post',
            forceRefresh: true,
          });

          if (rcEstimate && !rcEstimate.hasEnoughRc && !rcEstimate.exceedsMaxRc && rcEstimate.secondsToRecover > 0) {
            const nextTime = Date.now() + Math.max(60, rcEstimate.secondsToRecover) * 1000;
            const waitText = formatRecoveryDuration(rcEstimate.secondsToRecover, {
              d: state.t('scheduleDaysShort'),
              h: state.t('scheduleHoursShort'),
              m: state.t('scheduleMinsShort'),
            });
            await state.rescheduleItem(
              item.id,
              nextTime,
              'rc_recovery',
              state.t('queueRcDeferredHint').replace('{time}', waitText)
            );
            state.notify(
              state.t('queueRcDeferredNotify')
                .replace('{title}', item.title)
                .replace('{time}', waitText),
              'loading'
            );
            continue;
          }

          await state.publishItem(item, { silent: true });
        }
      } finally {
        isProcessingRef.current = false;
      }
    };

    void runSchedulerTick();
    const intervalId = setInterval(() => {
      void runSchedulerTick();
    }, SCHEDULER_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [isLoaded, isUnlocked, queue.length]);

  return { awaitingVaultIds };
}
