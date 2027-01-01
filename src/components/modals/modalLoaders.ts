import { usePerformanceStore } from '../../store/performanceStore';

type LoaderFn<T> = () => Promise<T>;

export interface ModalPreloadHandlers {
  onPointerEnter: () => void;
  onPointerDown: () => void;
  onFocus: () => void;
}

function createCachedLoader<T>(loader: LoaderFn<T>): LoaderFn<T> {
  let cachedPromise: Promise<T> | null = null;
  return () => {
    if (!cachedPromise) {
      cachedPromise = loader().catch((err) => {
        cachedPromise = null;
        throw err;
      });
    }
    return cachedPromise;
  };
}

export const loadUnlockPinModal = createCachedLoader(() =>
  import('./UnlockPinModal').then((m) => ({ default: m.UnlockPinModal })),
);
export const loadKeysModal = createCachedLoader(() =>
  import('./KeysModal').then((m) => ({ default: m.KeysModal })),
);
export const loadPublishModal = createCachedLoader(() =>
  import('./PublishModal').then((m) => ({ default: m.PublishModal })),
);
export const loadTemplatesModal = createCachedLoader(() =>
  import('./TemplatesModal').then((m) => ({ default: m.TemplatesModal })),
);
export const loadTagPresetsModal = createCachedLoader(() =>
  import('./TagPresetsModal').then((m) => ({ default: m.TagPresetsModal })),
);
export const loadSplitPostModal = createCachedLoader(() =>
  import('./SplitPostModal').then((m) => ({ default: m.SplitPostModal })),
);
export const loadDraftsModal = createCachedLoader(() =>
  import('./DraftsModal').then((m) => ({ default: m.DraftsModal })),
);
export const loadMentionsModal = createCachedLoader(() =>
  import('./MentionsModal').then((m) => ({ default: m.MentionsModal })),
);
export const loadQuickStyleMenu = createCachedLoader(() =>
  import('./QuickStyleMenu').then((m) => ({ default: m.QuickStyleMenu })),
);
export const loadAboutModal = createCachedLoader(() =>
  import('./AboutModal').then((m) => ({ default: m.AboutModal })),
);
export const loadTagGroupsModal = createCachedLoader(() =>
  import('./TagGroupsModal').then((m) => ({ default: m.TagGroupsModal })),
);
export const loadQueueModal = createCachedLoader(() =>
  import('./QueueModal').then((m) => ({ default: m.QueueModal })),
);
export const loadTableImportModal = createCachedLoader(() =>
  import('./TableImportModal').then((m) => ({ default: m.TableImportModal })),
);
export const loadVideoEmbedModal = createCachedLoader(() =>
  import('../editor/VideoEmbedModal').then((m) => ({ default: m.VideoEmbedModal })),
);
export const loadSettingsModal = createCachedLoader(() =>
  import('./SettingsModal').then((m) => ({ default: m.SettingsModal })),
);
export const loadPwaInstructionsModal = createCachedLoader(() =>
  import('./PwaInstructionsModal').then((m) => ({ default: m.PwaInstructionsModal })),
);
export const loadHiddenWalletModal = createCachedLoader(() =>
  import('../wallet/HiddenWalletModal').then((m) => ({ default: m.HiddenWalletModal })),
);
export const loadAudioPresetsModal = createCachedLoader(() =>
  import('./AudioPresetsModal').then((m) => ({ default: m.AudioPresetsModal })),
);
export const loadImageOptimizerModal = createCachedLoader(() =>
  import('../gallery/ImageOptimizerModal').then((m) => ({ default: m.ImageOptimizerModal })),
);
export const preloadFflate = createCachedLoader(() => import('fflate'));

/**
 * Reusable hover/press/focus handlers that warm a modal chunk on user intent
 * without failing loudly if offline or interrupted.
 */
export function getModalPreloadHandlers<T>(loader: LoaderFn<T>): ModalPreloadHandlers {
  const trigger = () => {
    void loader().catch(() => {});
  };
  return {
    onPointerEnter: trigger,
    onPointerDown: trigger,
    onFocus: trigger,
  };
}

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Returns true when background idle preloading should be skipped
 * (Data Saver enabled, very slow 2G connection, offline, or perf/low-GPU mode).
 */
export function shouldSkipBackgroundPreload(): boolean {
  if (typeof navigator === 'undefined') return true;
  if (navigator.onLine === false) return true;

  const navWithConn = navigator as Navigator & { connection?: NetworkInformationLike };
  const conn = navWithConn.connection;
  if (conn?.saveData === true) return true;
  if (conn?.effectiveType === 'slow-2g' || conn?.effectiveType === '2g') return true;

  try {
    const perfState = usePerformanceStore.getState();
    if (perfState.performanceMode || perfState.lowGpuMode) return true;
  } catch {
    // Ignore store access errors during isolated tests
  }

  return false;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  return window.matchMedia?.('(display-mode: standalone)').matches === true;
}

function getPwaOfflineEditorLoaders(): Array<LoaderFn<unknown>> {
  return [
    loadDraftsModal,
    loadTemplatesModal,
    loadQueueModal,
    loadTagGroupsModal,
    loadTagPresetsModal,
    loadMentionsModal,
    loadSplitPostModal,
    loadTableImportModal,
    loadVideoEmbedModal,
    loadQuickStyleMenu,
    loadSettingsModal,
    preloadFflate,
  ];
}

function getPreloadLoadersForProfile(): Array<LoaderFn<unknown>> {
  const webCore: Array<LoaderFn<unknown>> = [
    loadSettingsModal,
    loadQuickStyleMenu,
    loadPublishModal,
    loadKeysModal,
  ];

  if (!isStandalonePwa()) {
    return webCore;
  }

  // Standalone PWA profile warms offline-critical editor modals and ZIP helper
  // (HiddenWalletModal, AudioPresetsModal, and ImageOptimizerModal load strictly on intent)
  return Array.from(new Set([...webCore, ...getPwaOfflineEditorLoaders()]));
}

let hasScheduledPreload = false;
let hasWarmedPwaOfflineBundle = false;

export function preloadPwaOfflineEditorBundle(options?: { force?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (!options?.force && (hasWarmedPwaOfflineBundle || shouldSkipBackgroundPreload())) {
    return;
  }
  if (navigator.onLine === false) return;

  hasWarmedPwaOfflineBundle = true;
  const loaders = getPwaOfflineEditorLoaders();
  loaders.forEach((loader, index) => {
    window.setTimeout(() => {
      if (!options?.force && shouldSkipBackgroundPreload()) return;
      if (navigator.onLine === false) return;
      void loader().catch(() => {});
    }, index * 120);
  });
}

export function preloadFrequentModals(): void {
  if (shouldSkipBackgroundPreload()) return;

  const loaders = getPreloadLoadersForProfile();
  loaders.forEach((loader, index) => {
    window.setTimeout(() => {
      if (shouldSkipBackgroundPreload()) return;
      void loader().catch(() => {});
    }, index * 140);
  });
}

export function scheduleFrequentModalPreload(): () => void {
  if (typeof window === 'undefined' || hasScheduledPreload) {
    return () => {};
  }

  if (shouldSkipBackgroundPreload()) {
    return () => {};
  }

  hasScheduledPreload = true;

  if (import.meta.env.DEV) {
    const devTimerId = window.setTimeout(() => {
      if (!shouldSkipBackgroundPreload()) {
        void loadSettingsModal().catch(() => {});
      }
    }, 4500);
    return () => {
      window.clearTimeout(devTimerId);
    };
  }

  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };

  if (typeof win.requestIdleCallback === 'function') {
    const idleId = win.requestIdleCallback(() => {
      preloadFrequentModals();
    }, { timeout: 2000 });
    return () => {
      if (typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
    };
  }

  const timerId = window.setTimeout(() => {
    preloadFrequentModals();
  }, 1500);
  return () => {
    window.clearTimeout(timerId);
  };
}
