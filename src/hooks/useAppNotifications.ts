import { useEffect } from 'react';
import { useFeedbackStore, type PubLogState } from '../store/feedbackStore';
import { usePublishStore } from '../store/publishStore';

export type { PubLogState };

export interface UseAppNotificationsProps {
  t?: (key: any) => string;
}

/**
 * Thin compatibility facade backed by `useFeedbackStore` and `usePublishStore`.
 * Keeps the external `steem-app-notify` listener mounted once in App.
 */
export function useAppNotifications(_props: UseAppNotificationsProps = {}) {
  const pubLog = useFeedbackStore((s) => s.pubLog);
  const setPubLog = useFeedbackStore((s) => s.setPubLog);
  const clearPubLogTimer = useFeedbackStore((s) => s.clearPubLogTimer);
  const notify = useFeedbackStore((s) => s.notify);

  const quickTags = usePublishStore((s) => s.quickTags);
  const setQuickTags = usePublishStore((s) => s.setQuickTags);
  const pinTag = usePublishStore((s) => s.pinTag);
  const autoInbox = usePublishStore((s) => s.autoInbox);
  const setAutoInbox = usePublishStore((s) => s.setAutoInbox);
  const handleSetAutoInbox = usePublishStore((s) => s.handleSetAutoInbox);

  useEffect(() => {
    const handleExternalNotify = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{ msg?: string; type?: 'success' | 'error' | 'loading' }>
      ).detail;
      if (detail?.msg) {
        useFeedbackStore.getState().notify(detail.msg, detail.type || 'success');
      }
    };
    window.addEventListener('steem-app-notify', handleExternalNotify);
    return () => {
      window.removeEventListener('steem-app-notify', handleExternalNotify);
      useFeedbackStore.getState().clearPubLogTimer();
    };
  }, []);

  return {
    pubLog,
    setPubLog,
    clearPubLogTimer,
    notify,
    quickTags,
    setQuickTags,
    pinTag,
    autoInbox,
    setAutoInbox,
    handleSetAutoInbox,
  };
}
