export const STORAGE_KEY_PEXELS_RAW = 'steem_pexels_key_raw';
export const STORAGE_KEY_PIXABAY_RAW = 'steem_pixabay_key';
export const STORAGE_KEY_UNSPLASH_ACCESS_RAW = 'steem_unsplash_access_key';
export const STORAGE_KEY_UNSPLASH_APP_ID = 'steem_unsplash_app_id';
export const STORAGE_KEY_UNSPLASH_SECRET = 'steem_unsplash_secret_key';

export function readRawPexelsKey(): string | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    return localStorage.getItem(STORAGE_KEY_PEXELS_RAW);
  } catch {
    return null;
  }
}

export function saveRawMediaApiKey(
  provider: 'pexels' | 'pixabay' | 'unsplashAccess',
  value: string,
): void {
  if (typeof localStorage === 'undefined') return;
  const keyMap = {
    pexels: STORAGE_KEY_PEXELS_RAW,
    pixabay: STORAGE_KEY_PIXABAY_RAW,
    unsplashAccess: STORAGE_KEY_UNSPLASH_ACCESS_RAW,
  } as const;
  try {
    localStorage.setItem(keyMap[provider], value);
  } catch {
    // ignore
  }
}

export function clearRawMediaApiKeys(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY_PEXELS_RAW);
    localStorage.removeItem(STORAGE_KEY_PIXABAY_RAW);
    localStorage.removeItem(STORAGE_KEY_UNSPLASH_APP_ID);
    localStorage.removeItem(STORAGE_KEY_UNSPLASH_ACCESS_RAW);
    localStorage.removeItem(STORAGE_KEY_UNSPLASH_SECRET);
  } catch {
    // ignore
  }
}
