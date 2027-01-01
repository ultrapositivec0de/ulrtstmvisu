export interface SwOfflineStatus {
  ready: boolean;
  cachedCount: number;
  totalCount?: number;
  failedCount?: number;
  version?: string;
}

export async function getActiveServiceWorker(): Promise<ServiceWorker | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  if (navigator.serviceWorker.controller) {
    return navigator.serviceWorker.controller;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    return reg.active || reg.waiting || reg.installing || null;
  } catch {
    return null;
  }
}

export function postMessageToSw(
  worker: ServiceWorker | null,
  message: Record<string, unknown>,
): boolean {
  if (!worker) return false;
  try {
    worker.postMessage(message);
    return true;
  } catch {
    return false;
  }
}

async function requestSwWithReply<T>(
  message: Record<string, unknown>,
  timeoutMs = 8000,
): Promise<T | null> {
  const worker = await getActiveServiceWorker();
  if (!worker || typeof MessageChannel === 'undefined') {
    return null;
  }

  return new Promise<T | null>((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => {
      channel.port1.onmessage = null;
      resolve(null);
    }, timeoutMs);

    channel.port1.onmessage = (event) => {
      window.clearTimeout(timer);
      channel.port1.onmessage = null;
      resolve((event.data as T) ?? null);
    };

    try {
      worker.postMessage(message, [channel.port2]);
    } catch {
      window.clearTimeout(timer);
      resolve(null);
    }
  });
}

export function cacheActiveLocaleInSw(lang: string): void {
  if (!lang || !import.meta.env.PROD) return;
  void getActiveServiceWorker().then((worker) => {
    postMessageToSw(worker, { type: 'CACHE_LOCALE', lang });
  });
}

export async function warmOfflineEditorInSw(lang: string): Promise<SwOfflineStatus | null> {
  if (!import.meta.env.PROD) return null;
  return requestSwWithReply<SwOfflineStatus>({ type: 'WARM_OFFLINE_EDITOR', lang }, 25000);
}

export async function getSwOfflineStatus(lang: string): Promise<SwOfflineStatus | null> {
  if (!import.meta.env.PROD) return null;
  return requestSwWithReply<SwOfflineStatus>({ type: 'GET_OFFLINE_STATUS', lang }, 6000);
}

export function applySwUpdate(waitingWorker: ServiceWorker | null): void {
  if (!waitingWorker || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  let reloaded = false;
  const onControllerChange = () => {
    if (reloaded) return;
    reloaded = true;
    navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    window.location.reload();
  };

  navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
  postMessageToSw(waitingWorker, { type: 'SKIP_WAITING' });
}
