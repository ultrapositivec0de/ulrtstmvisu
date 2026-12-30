type LoaderFn<T> = () => Promise<T>;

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
  import('./UnlockPinModal').then((m) => ({ default: m.UnlockPinModal }))
);
export const loadKeysModal = createCachedLoader(() =>
  import('./KeysModal').then((m) => ({ default: m.KeysModal }))
);
export const loadPublishModal = createCachedLoader(() =>
  import('./PublishModal').then((m) => ({ default: m.PublishModal }))
);
export const loadTemplatesModal = createCachedLoader(() =>
  import('./TemplatesModal').then((m) => ({ default: m.TemplatesModal }))
);
export const loadTagPresetsModal = createCachedLoader(() =>
  import('./TagPresetsModal').then((m) => ({ default: m.TagPresetsModal }))
);
export const loadSplitPostModal = createCachedLoader(() =>
  import('./SplitPostModal').then((m) => ({ default: m.SplitPostModal }))
);
export const loadDraftsModal = createCachedLoader(() =>
  import('./DraftsModal').then((m) => ({ default: m.DraftsModal }))
);
export const loadMentionsModal = createCachedLoader(() =>
  import('./MentionsModal').then((m) => ({ default: m.MentionsModal }))
);
export const loadQuickStyleMenu = createCachedLoader(() =>
  import('./QuickStyleMenu').then((m) => ({ default: m.QuickStyleMenu }))
);
export const loadAboutModal = createCachedLoader(() =>
  import('./AboutModal').then((m) => ({ default: m.AboutModal }))
);
export const loadTagGroupsModal = createCachedLoader(() =>
  import('./TagGroupsModal').then((m) => ({ default: m.TagGroupsModal }))
);
export const loadQueueModal = createCachedLoader(() =>
  import('./QueueModal').then((m) => ({ default: m.QueueModal }))
);
export const loadTableImportModal = createCachedLoader(() =>
  import('./TableImportModal').then((m) => ({ default: m.TableImportModal }))
);
export const loadVideoEmbedModal = createCachedLoader(() =>
  import('../editor/VideoEmbedModal').then((m) => ({ default: m.VideoEmbedModal }))
);
export const loadSettingsModal = createCachedLoader(() =>
  import('./SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
export const loadPwaInstructionsModal = createCachedLoader(() =>
  import('./PwaInstructionsModal').then((m) => ({ default: m.PwaInstructionsModal }))
);
export const loadHiddenWalletModal = createCachedLoader(() =>
  import('../wallet/HiddenWalletModal').then((m) => ({ default: m.HiddenWalletModal }))
);
export const loadAudioPresetsModal = createCachedLoader(() =>
  import('./AudioPresetsModal').then((m) => ({ default: m.AudioPresetsModal }))
);
export const loadImageOptimizerModal = createCachedLoader(() =>
  import('../gallery/ImageOptimizerModal').then((m) => ({ default: m.ImageOptimizerModal }))
);

let hasScheduledPreload = false;

export function preloadFrequentModals(): void {
  const loaders = [
    loadSettingsModal,
    loadKeysModal,
    loadQuickStyleMenu,
    loadPublishModal,
    loadHiddenWalletModal,
  ];
  loaders.forEach((loader, index) => {
    window.setTimeout(() => {
      void loader();
    }, index * 140);
  });
}

export function scheduleFrequentModalPreload(): () => void {
  if (typeof window === 'undefined' || hasScheduledPreload) {
    return () => {};
  }

  hasScheduledPreload = true;

  if (import.meta.env.DEV) {
    const devTimerId = window.setTimeout(() => {
      void loadSettingsModal();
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
