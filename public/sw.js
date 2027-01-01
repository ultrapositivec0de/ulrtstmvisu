const CACHE_NAME = 'steem-editor-pro-v4.8.22';
const FONT_CACHE_NAME = 'steem-editor-fonts-v1';
const FALLBACK_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './favicon.png',
  './icon-192.png',
];

function toAbsoluteUrl(asset) {
  return new URL(asset, self.location).href;
}

async function fetchPrecacheManifest() {
  try {
    const manifestUrl = toAbsoluteUrl('./precache-manifest.json');
    const response = await fetch(manifestUrl, { cache: 'no-store' });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data || !Array.isArray(data.core)) return null;
    return data;
  } catch (err) {
    console.warn('[SW] Could not fetch precache-manifest.json:', err);
    return null;
  }
}

async function cacheAssetList(cacheName, assets, { skipExisting = false } = {}) {
  const uniqueUrls = Array.from(
    new Set(assets.filter((a) => typeof a === 'string' && a.length > 0).map(toAbsoluteUrl)),
  );
  if (uniqueUrls.length === 0) {
    return { cachedCount: 0, failedCount: 0 };
  }

  const cache = await caches.open(cacheName);
  let cachedCount = 0;
  let failedCount = 0;

  await Promise.allSettled(
    uniqueUrls.map(async (url) => {
      try {
        if (skipExisting) {
          const existing = await cache.match(url);
          if (existing) {
            cachedCount += 1;
            return;
          }
        }
        await cache.add(url);
        cachedCount += 1;
      } catch (err) {
        failedCount += 1;
        console.warn('[SW] Failed to pre-cache asset:', url, err);
      }
    }),
  );

  return { cachedCount, failedCount };
}

function isFontRequest(url) {
  return /\.(woff2|woff|otf|ttf)$/i.test(url.pathname);
}

// On install, pre-cache core shell, editor chunks, and core fonts safely.
// Only skipWaiting on initial install (no active controller) so updates wait for user consent.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const manifest = await fetchPrecacheManifest();
      const coreAssets = manifest?.core?.length ? manifest.core : FALLBACK_ASSETS;
      const fontAssets = manifest?.fonts?.length ? manifest.fonts : [];

      await cacheAssetList(CACHE_NAME, coreAssets);
      if (fontAssets.length > 0) {
        await cacheAssetList(FONT_CACHE_NAME, fontAssets, { skipExisting: true });
      }

      if (!self.registration.active) {
        await self.skipWaiting();
      }
    })(),
  );
});

// Clean up stale caches on activation, keeping current app cache and immutable font cache.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME && cacheName !== FONT_CACHE_NAME) {
              console.log('[SW] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
            return undefined;
          }),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function handleCacheLocale(lang) {
  if (!lang || typeof lang !== 'string') return { cachedCount: 0, failedCount: 0 };
  const manifest = await fetchPrecacheManifest();
  const localeAssets = manifest?.locales?.[lang];
  if (!Array.isArray(localeAssets) || localeAssets.length === 0) {
    return { cachedCount: 0, failedCount: 0 };
  }
  return cacheAssetList(CACHE_NAME, localeAssets, { skipExisting: true });
}

async function handleWarmOfflineEditor(lang) {
  const manifest = await fetchPrecacheManifest();
  if (!manifest) {
    const res = await cacheAssetList(CACHE_NAME, FALLBACK_ASSETS);
    return { ready: res.failedCount === 0, ...res, version: CACHE_NAME };
  }

  const coreAndEditor = Array.from(
    new Set([
      ...(Array.isArray(manifest.core) ? manifest.core : []),
      ...(Array.isArray(manifest.offlineEditor) ? manifest.offlineEditor : []),
      ...(lang && Array.isArray(manifest.locales?.[lang]) ? manifest.locales[lang] : []),
    ]),
  );
  const fonts = Array.isArray(manifest.fonts) ? manifest.fonts : [];

  const coreRes = await cacheAssetList(CACHE_NAME, coreAndEditor, { skipExisting: true });
  const fontRes = await cacheAssetList(FONT_CACHE_NAME, fonts, { skipExisting: true });

  const cachedCount = coreRes.cachedCount + fontRes.cachedCount;
  const failedCount = coreRes.failedCount + fontRes.failedCount;
  return {
    ready: failedCount === 0 && coreRes.cachedCount > 0,
    cachedCount,
    failedCount,
    version: manifest.version || CACHE_NAME,
  };
}

async function handleGetOfflineStatus(lang) {
  const manifest = await fetchPrecacheManifest();
  if (!manifest) {
    const cache = await caches.open(CACHE_NAME);
    const hasShell = Boolean(await cache.match(toAbsoluteUrl('./index.html')));
    return {
      ready: hasShell,
      cachedCount: hasShell ? 1 : 0,
      totalCount: 1,
      version: CACHE_NAME,
    };
  }

  const requiredAssets = Array.from(
    new Set([
      ...(Array.isArray(manifest.core) ? manifest.core : []),
      ...(Array.isArray(manifest.offlineEditor) ? manifest.offlineEditor : []),
      ...(lang && Array.isArray(manifest.locales?.[lang]) ? manifest.locales[lang] : []),
    ]),
  );

  const appCache = await caches.open(CACHE_NAME);
  let cachedCount = 0;
  await Promise.all(
    requiredAssets.map(async (asset) => {
      if (await appCache.match(toAbsoluteUrl(asset))) {
        cachedCount += 1;
      }
    }),
  );

  return {
    ready: requiredAssets.length > 0 && cachedCount >= requiredAssets.length,
    cachedCount,
    totalCount: requiredAssets.length,
    version: manifest.version || CACHE_NAME,
  };
}

// Allow client to trigger skipWaiting, locale caching, offline warm-up, and readiness checks
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data.type !== 'string') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'CACHE_LOCALE') {
    event.waitUntil(handleCacheLocale(data.lang));
    return;
  }

  if (data.type === 'WARM_OFFLINE_EDITOR') {
    event.waitUntil(
      handleWarmOfflineEditor(data.lang).then((result) => {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage(result);
        }
        return self.clients.matchAll({ type: 'window' }).then((clients) => {
          clients.forEach((client) => {
            client.postMessage({ type: 'OFFLINE_READY', ...result });
          });
        });
      }),
    );
    return;
  }

  if (data.type === 'GET_OFFLINE_STATUS') {
    event.waitUntil(
      handleGetOfflineStatus(data.lang).then((result) => {
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage(result);
        }
      }),
    );
  }
});

// Fetch handler: Intelligent routing preserving fast online updates and full offline editor support
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // 1. Do not cache or intercept cross-origin external requests or Vite dev server module URLs
  if (url.origin !== self.location.origin) {
    return;
  }

  if (
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/@fs') ||
    url.pathname.startsWith('/@id') ||
    url.pathname.startsWith('/@react-refresh') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Never serve a stale precache-manifest.json
  if (url.pathname.endsWith('/precache-manifest.json')) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' }).catch(() => caches.match(event.request)),
    );
    return;
  }

  const swBasePath = new URL('./', self.location).pathname;

  // 2. Navigation / HTML Document requests: Network-First with Cache Fallback
  if (
    event.request.mode === 'navigate' ||
    url.pathname === swBasePath ||
    url.pathname === '/' ||
    url.pathname.endsWith('.html')
  ) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const cacheCopy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cacheCopy));
          }
          return networkResponse;
        })
        .catch(() =>
          caches.match(event.request).then(
            (cached) =>
              cached ||
              caches.match(toAbsoluteUrl('./index.html')) ||
              caches.match(toAbsoluteUrl('./')),
          ),
        ),
    );
    return;
  }

  // 3. Immutable font files -> Cache-First in dedicated FONT_CACHE_NAME
  if (isFontRequest(url)) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const cacheCopy = networkResponse.clone();
            caches.open(FONT_CACHE_NAME).then((cache) => cache.put(event.request, cacheCopy));
          }
          return networkResponse;
        });
      }),
    );
    return;
  }

  // 4. Vite content-hashed static assets (/assets/*) -> Cache-First
  const isHashedAsset = url.pathname.includes('/assets/');
  if (isHashedAsset) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const cacheCopy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cacheCopy));
          }
          return networkResponse;
        });
      }),
    );
    return;
  }

  // 5. Non-hashed static files (manifest, icons, images): Stale-While-Revalidate
  const isStaticFile = /\.(png|jpg|jpeg|gif|svg|webp|ico|json)$/i.test(url.pathname);
  if (isStaticFile) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              const cacheCopy = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cacheCopy));
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      }),
    );
    return;
  }

  // 6. Default: Network with Cache fallback
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const cacheCopy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cacheCopy));
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request)),
  );
});
