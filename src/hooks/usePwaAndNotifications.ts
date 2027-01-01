import { useEffect, useRef, useMemo, useCallback } from 'react';
import { SteemNotification } from '../types';
import { callWithFallback } from '../lib/steem';
import { usePerformanceStore } from '../store/performanceStore';
import { useNotificationsStore } from '../store/notificationsStore';
import { useReaderStore } from '../store/readerStore';
import { useEditorStore } from '../store/editorStore';
import {
  cacheActiveLocaleInSw,
  warmOfflineEditorInSw,
} from '../services/pwa/swBridge';
import {
  preloadPwaOfflineEditorBundle,
  shouldSkipBackgroundPreload,
} from '../components/modals/modalLoaders';

interface UsePwaAndNotificationsProps {
  t: (key: any) => string;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  currentUser: string;
}

export function usePwaAndNotifications({
  t,
  notify,
  currentUser,
}: UsePwaAndNotificationsProps) {
  const notifEnabled = useNotificationsStore((s) => s.notifEnabled);
  const setNotifEnabled = useNotificationsStore((s) => s.setNotifEnabled);
  const notifications = useNotificationsStore((s) => s.notifications);
  const setNotifications = useNotificationsStore((s) => s.setNotifications);
  const rawNotifications = useNotificationsStore((s) => s.rawNotifications);
  const setRawNotifications = useNotificationsStore((s) => s.setRawNotifications);
  const showNotificationPopup = useNotificationsStore((s) => s.showNotificationPopup);
  const setShowNotificationPopup = useNotificationsStore((s) => s.setShowNotificationPopup);
  const showNotificationList = useNotificationsStore((s) => s.showNotificationList);
  const setShowNotificationList = useNotificationsStore((s) => s.setShowNotificationList);
  const mutedUsers = useNotificationsStore((s) => s.mutedUsers);
  const setMutedUsers = useNotificationsStore((s) => s.setMutedUsers);

  const deferredPrompt = useNotificationsStore((s) => s.deferredPrompt);
  const setDeferredPrompt = useNotificationsStore((s) => s.setDeferredPrompt);
  const isPwaInstalled = useNotificationsStore((s) => s.isPwaInstalled);
  const setIsPwaInstalled = useNotificationsStore((s) => s.setIsPwaInstalled);
  const showPwaBanner = useNotificationsStore((s) => s.showPwaBanner);
  const setShowPwaBanner = useNotificationsStore((s) => s.setShowPwaBanner);
  const showPwaInstructionsModal = useNotificationsStore((s) => s.showPwaInstructionsModal);
  const setShowPwaInstructionsModal = useNotificationsStore((s) => s.setShowPwaInstructionsModal);

  const visibleNotifications = useMemo(() => {
    return notifications.filter(
      (n) => !mutedUsers.includes(n.author) && (!n.parent_author || !mutedUsers.includes(n.parent_author)),
    );
  }, [notifications, mutedUsers]);

  const lastFetchedNotificationTime = useRef<string | null>(
    typeof localStorage !== 'undefined' ? localStorage.getItem('steem_last_notif_time') : null,
  );

  const markAllAsRead = useCallback(() => {
    const store = useNotificationsStore.getState();
    store.setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));

    const permlinks = store.rawNotifications
      .map((r) => r?.permlink)
      .filter((p): p is string => typeof p === 'string' && p.length > 0);
    useReaderStore.getState().markRepliesHidden(permlinks);

    window.dispatchEvent(new Event('steem_mark_all_read'));
  }, []);

  // Fetch muted users globally
  useEffect(() => {
    if (!currentUser) {
      useNotificationsStore.getState().setMutedUsers([]);
      return;
    }

    const fetchMuted = async () => {
      try {
        const result = await callWithFallback('condenser_api.get_following', [currentUser, '', 'ignore', 1000]);
        if (result && Array.isArray(result)) {
          const fetched = result.map((f: any) => f.following);
          useNotificationsStore.getState().setMutedUsers(fetched);
        }
      } catch (err) {
        console.warn('Failed to fetch muted users globally:', err);
      }
    };

    fetchMuted();
    const interval = setInterval(fetchMuted, 300000);
    return () => clearInterval(interval);
  }, [currentUser]);

  // Poll for notifications
  useEffect(() => {
    if (!currentUser || !notifEnabled) return;

    const fetchNotifs = async () => {
      try {
        let readerConfig: any = null;
        try {
          const saved = localStorage.getItem('steem_reader_config_v1');
          if (saved) readerConfig = JSON.parse(saved);
        } catch {
          // ignore
        }

        if (!readerConfig || !readerConfig.autoShowInbox) {
          return;
        }

        let results: any[] = await callWithFallback('bridge.get_account_posts', {
          sort: 'replies',
          account: currentUser,
          limit: 50,
        }).catch(() => null);

        if (results && Array.isArray(results)) {
          results = results.filter((p) => p.author !== currentUser && p.parent_author === currentUser);
        }

        if (!results) {
          const state: any = await callWithFallback('condenser_api.get_state', [`/@${currentUser}/recent-replies`]).catch(() => null);
          if (state && state.content) {
            results = Object.values(state.content);
            results = results.filter((p: any) => p.author !== currentUser && p.parent_author === currentUser);
            results.sort((a: any, b: any) => new Date(b.created).getTime() - new Date(a.created).getTime());
            results = results.slice(0, 50);
          }
        }

        if (results && Array.isArray(results) && results.length > 0) {
          let filteredResults = results.filter((r) => !mutedUsers.includes(r.author));

          if (readerConfig) {
            if (readerConfig.onlyWhitelist && readerConfig.whiteList && readerConfig.whiteList.length > 0) {
              filteredResults = filteredResults.filter((r: any) => readerConfig.whiteList.includes(r.author));
            } else if (readerConfig.blackList && readerConfig.blackList.length > 0) {
              filteredResults = filteredResults.filter((r: any) => !readerConfig.blackList.includes(r.author));
            }
            if (readerConfig.excludeMuted && readerConfig.mutedUsers) {
              filteredResults = filteredResults.filter((r: any) => !readerConfig.mutedUsers.includes(r.author));
            }
          }

          const store = useNotificationsStore.getState();
          store.setRawNotifications(filteredResults);

          if (filteredResults.length === 0) return;

          const newNotifs: SteemNotification[] = filteredResults.map((r) => ({
            id: r.permlink,
            type: 'reply',
            author: r.author,
            permlink: r.permlink,
            parent_author: r.parent_author,
            parent_permlink: r.parent_permlink,
            body: r.body,
            timestamp: r.created,
            isRead: false,
          }));

          const newest = newNotifs[0];
          if (lastFetchedNotificationTime.current && newest.timestamp > lastFetchedNotificationTime.current) {
            localStorage.setItem('steem_last_notif_time', newest.timestamp);
            store.setShowNotificationPopup(newest);
            setTimeout(() => useNotificationsStore.getState().setShowNotificationPopup(null), 10000);
          }
          lastFetchedNotificationTime.current = newest.timestamp;
          store.setNotifications((prev) => {
            const existingIds = new Set(prev.map((n) => n.id));
            const batch = [...prev];
            newNotifs.forEach((n) => {
              if (!existingIds.has(n.id)) batch.unshift(n);
            });
            return batch.slice(0, 50);
          });
        }
      } catch (err) {
        console.warn('Notification poll failed:', err);
      }
    };

    const { performanceMode, lowGpuMode } = usePerformanceStore.getState();
    const isReduced = performanceMode || lowGpuMode;
    const pollMs = isReduced ? 150000 : 60000;

    const runPoll = () => {
      if (isReduced && typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      fetchNotifs();
    };

    fetchNotifs();
    const interval = setInterval(runPoll, pollMs);
    return () => clearInterval(interval);
  }, [currentUser, notifEnabled, mutedUsers]);

  useEffect(() => {
    const standaloneMedia = window.matchMedia('(display-mode: standalone)');
    const wcoMedia = window.matchMedia('(display-mode: window-controls-overlay)');
    const store = useNotificationsStore.getState();

    const checkStandalone = () => {
      const isStandalone =
        standaloneMedia.matches ||
        wcoMedia.matches ||
        (navigator as any).standalone === true;
      if (isStandalone) {
        store.setIsPwaInstalled(true);
        store.setShowPwaBanner(false);
      }
    };
    checkStandalone();

    standaloneMedia.addEventListener?.('change', checkStandalone);
    wcoMedia.addEventListener?.('change', checkStandalone);

    if ((window as any).__steemDeferredInstallPrompt) {
      store.setDeferredPrompt((window as any).__steemDeferredInstallPrompt);
    }

    let swMessageHandler: ((event: MessageEvent) => void) | null = null;
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      if (import.meta.env.PROD) {
        const baseHref = document.baseURI || window.location.href;
        const baseDir = baseHref.split('?')[0].split('#')[0].replace(/\/[^/]*$/, '/');
        const swUrl = new URL('sw.js', baseDir).href;

        swMessageHandler = (event: MessageEvent) => {
          if (event.data?.type === 'OFFLINE_READY') {
            useNotificationsStore.getState().setSwOfflineReady(Boolean(event.data.ready));
          }
        };
        navigator.serviceWorker.addEventListener('message', swMessageHandler);

        navigator.serviceWorker
          .register(swUrl, { scope: baseDir })
          .then((reg) => {
            console.log('PWA Service Worker registered successfully:', reg.scope);

            const notifyWaiting = (worker: ServiceWorker | null) => {
              if (!worker) return;
              const s = useNotificationsStore.getState();
              s.setSwWaitingWorker(worker);
              s.setSwUpdateAvailable(true);
            };

            if (reg.waiting && navigator.serviceWorker.controller) {
              notifyWaiting(reg.waiting);
            }

            reg.addEventListener('updatefound', () => {
              const installing = reg.installing;
              if (!installing) return;
              installing.addEventListener('statechange', () => {
                if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                  notifyWaiting(installing);
                }
              });
            });

            const activeLang = useEditorStore.getState().currentLang || 'uk';
            cacheActiveLocaleInSw(activeLang);

            const isStandaloneNow =
              standaloneMedia.matches ||
              wcoMedia.matches ||
              (navigator as any).standalone === true;
            if (isStandaloneNow && !shouldSkipBackgroundPreload()) {
              const win = window as Window & {
                requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
              };
              const runWarm = () => {
                if (shouldSkipBackgroundPreload()) return;
                void warmOfflineEditorInSw(useEditorStore.getState().currentLang || 'uk').then((res) => {
                  if (res?.ready) {
                    useNotificationsStore.getState().setSwOfflineReady(true);
                  }
                });
                preloadPwaOfflineEditorBundle();
              };
              if (typeof win.requestIdleCallback === 'function') {
                win.requestIdleCallback(runWarm, { timeout: 3000 });
              } else {
                window.setTimeout(runWarm, 2000);
              }
            }
          })
          .catch((err) => {
            console.warn('PWA Service Worker registration skipped/unavailable:', err);
          });
      } else {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => {
            regs.forEach((reg) => {
              void reg.unregister();
            });
          })
          .catch(() => {
            // ignore SW cleanup errors in restricted contexts
          });
      }
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      (window as any).__steemDeferredInstallPrompt = e;
      useNotificationsStore.getState().setDeferredPrompt(e);
    };

    const handleEarlyPromptReady = (e: Event) => {
      const detail = (e as CustomEvent).detail || (window as any).__steemDeferredInstallPrompt;
      if (detail) {
        useNotificationsStore.getState().setDeferredPrompt(detail);
      }
    };

    const handleAppInstalled = () => {
      (window as any).__steemDeferredInstallPrompt = null;
      const s = useNotificationsStore.getState();
      s.setIsPwaInstalled(true);
      s.setDeferredPrompt(null);
      s.setShowPwaBanner(false);
      notify(t('pwaInstalled'), 'success');

      const activeLang = useEditorStore.getState().currentLang || 'uk';
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        void warmOfflineEditorInSw(activeLang).then((res) => {
          if (res?.ready) {
            useNotificationsStore.getState().setSwOfflineReady(true);
          }
        });
        preloadPwaOfflineEditorBundle({ force: true });
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('steem_pwa_prompt_ready', handleEarlyPromptReady);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('steem_pwa_app_installed', handleAppInstalled);

    return () => {
      standaloneMedia.removeEventListener?.('change', checkStandalone);
      wcoMedia.removeEventListener?.('change', checkStandalone);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('steem_pwa_prompt_ready', handleEarlyPromptReady);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('steem_pwa_app_installed', handleAppInstalled);
      if (swMessageHandler && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', swMessageHandler);
      }
    };
  }, [t, notify]);

  const handleInstallPwa = useCallback(async () => {
    const store = useNotificationsStore.getState();
    const promptEvent =
      store.deferredPrompt ||
      (typeof window !== 'undefined' ? (window as any).__steemDeferredInstallPrompt : null);

    if (promptEvent && typeof promptEvent.prompt === 'function') {
      try {
        await promptEvent.prompt();
        const { outcome } = await promptEvent.userChoice;
        console.log(`PWA installation user outcome: ${outcome}`);
        store.setDeferredPrompt(null);
        if (typeof window !== 'undefined') {
          (window as any).__steemDeferredInstallPrompt = null;
        }
        if (outcome === 'accepted') {
          store.setIsPwaInstalled(true);
          store.setShowPwaBanner(false);
          notify(t('pwaInstalled'), 'success');
        }
        return;
      } catch (err) {
        console.warn('Failed to trigger native PWA prompt, falling back to manual guide:', err);
        store.setDeferredPrompt(null);
        if (typeof window !== 'undefined') {
          (window as any).__steemDeferredInstallPrompt = null;
        }
      }
    }

    if (store.isPwaInstalled) {
      notify(t('pwaAlreadyInstalled'), 'success');
    } else {
      store.setShowPwaInstructionsModal(true);
    }
  }, [notify, t]);

  return {
    deferredPrompt,
    setDeferredPrompt,
    isPwaInstalled,
    setIsPwaInstalled,
    showPwaBanner,
    setShowPwaBanner,
    showPwaInstructionsModal,
    setShowPwaInstructionsModal,
    handleInstallPwa,
    notifEnabled,
    setNotifEnabled,
    notifications,
    setNotifications,
    rawNotifications,
    setRawNotifications,
    showNotificationPopup,
    setShowNotificationPopup,
    showNotificationList,
    setShowNotificationList,
    mutedUsers,
    setMutedUsers,
    visibleNotifications,
    markAllAsRead,
  };
}
