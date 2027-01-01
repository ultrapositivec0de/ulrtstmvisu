import { create } from 'zustand';
import type { SteemNotification } from '../types';

function loadInitialNotifEnabled(): boolean {
  if (typeof localStorage === 'undefined') return true;
  return localStorage.getItem('steem_notif_enabled') !== 'false';
}

function loadInitialMutedUsers(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const saved = localStorage.getItem('steem_muted_users');
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function loadInitialDeferredPrompt(): any {
  if (typeof window !== 'undefined') {
    return (window as any).__steemDeferredInstallPrompt || null;
  }
  return null;
}

function loadInitialIsPwaInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  const hasMatchMedia = typeof window.matchMedia === 'function';
  return (
    (hasMatchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    (hasMatchMedia && window.matchMedia('(display-mode: window-controls-overlay)').matches) ||
    (navigator as any).standalone === true
  );
}

function loadInitialShowPwaBanner(): boolean {
  if (typeof localStorage === 'undefined') return true;
  try {
    return localStorage.getItem('steem_pwa_banner_dismissed') !== 'true';
  } catch {
    return true;
  }
}

export interface NotificationsStoreState {
  // Notifications
  notifEnabled: boolean;
  notifications: SteemNotification[];
  rawNotifications: any[];
  showNotificationPopup: SteemNotification | null;
  showNotificationList: boolean;
  mutedUsers: string[];

  // PWA
  deferredPrompt: any;
  isPwaInstalled: boolean;
  showPwaBanner: boolean;
  showPwaInstructionsModal: boolean;
  swUpdateAvailable: boolean;
  swWaitingWorker: ServiceWorker | null;
  swOfflineReady: boolean;

  setNotifEnabled: (val: boolean | ((prev: boolean) => boolean)) => void;
  setNotifications: (
    val: SteemNotification[] | ((prev: SteemNotification[]) => SteemNotification[]),
  ) => void;
  setRawNotifications: (val: any[] | ((prev: any[]) => any[])) => void;
  setShowNotificationPopup: (
    val:
      | SteemNotification
      | null
      | ((prev: SteemNotification | null) => SteemNotification | null),
  ) => void;
  setShowNotificationList: (val: boolean | ((prev: boolean) => boolean)) => void;
  setMutedUsers: (val: string[] | ((prev: string[]) => string[])) => void;

  setDeferredPrompt: (prompt: any) => void;
  setIsPwaInstalled: (val: boolean | ((prev: boolean) => boolean)) => void;
  setShowPwaBanner: (val: boolean | ((prev: boolean) => boolean)) => void;
  setShowPwaInstructionsModal: (val: boolean | ((prev: boolean) => boolean)) => void;
  setSwUpdateAvailable: (val: boolean) => void;
  setSwWaitingWorker: (worker: ServiceWorker | null) => void;
  setSwOfflineReady: (val: boolean) => void;
}

export const useNotificationsStore = create<NotificationsStoreState>((set) => ({
  notifEnabled: loadInitialNotifEnabled(),
  notifications: [],
  rawNotifications: [],
  showNotificationPopup: null,
  showNotificationList: false,
  mutedUsers: loadInitialMutedUsers(),

  deferredPrompt: loadInitialDeferredPrompt(),
  isPwaInstalled: loadInitialIsPwaInstalled(),
  showPwaBanner: loadInitialShowPwaBanner(),
  showPwaInstructionsModal: false,
  swUpdateAvailable: false,
  swWaitingWorker: null,
  swOfflineReady: false,

  setNotifEnabled: (val) =>
    set((state) => {
      const next = typeof val === 'function' ? val(state.notifEnabled) : val;
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem('steem_notif_enabled', String(next));
        } catch {
          // ignore
        }
      }
      return { notifEnabled: next };
    }),

  setNotifications: (val) =>
    set((state) => ({
      notifications: typeof val === 'function' ? val(state.notifications) : val,
    })),

  setRawNotifications: (val) =>
    set((state) => ({
      rawNotifications: typeof val === 'function' ? val(state.rawNotifications) : val,
    })),

  setShowNotificationPopup: (val) =>
    set((state) => ({
      showNotificationPopup:
        typeof val === 'function' ? val(state.showNotificationPopup) : val,
    })),

  setShowNotificationList: (val) =>
    set((state) => ({
      showNotificationList: typeof val === 'function' ? val(state.showNotificationList) : val,
    })),

  setMutedUsers: (val) =>
    set((state) => {
      const next = typeof val === 'function' ? val(state.mutedUsers) : val;
      if (typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem('steem_muted_users', JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      return { mutedUsers: next };
    }),

  setDeferredPrompt: (deferredPrompt) => set({ deferredPrompt }),

  setIsPwaInstalled: (val) =>
    set((state) => ({
      isPwaInstalled: typeof val === 'function' ? val(state.isPwaInstalled) : val,
    })),

  setShowPwaBanner: (val) =>
    set((state) => ({
      showPwaBanner: typeof val === 'function' ? val(state.showPwaBanner) : val,
    })),

  setShowPwaInstructionsModal: (val) =>
    set((state) => ({
      showPwaInstructionsModal:
        typeof val === 'function' ? val(state.showPwaInstructionsModal) : val,
    })),

  setSwUpdateAvailable: (swUpdateAvailable) => set({ swUpdateAvailable }),
  setSwWaitingWorker: (swWaitingWorker) => set({ swWaitingWorker }),
  setSwOfflineReady: (swOfflineReady) => set({ swOfflineReady }),
}));
