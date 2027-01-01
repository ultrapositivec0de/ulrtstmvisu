import type { SteemPost } from '../../types';

export const STORAGE_KEY_CURATION_CACHE = 'steem_cached_curation_posts';

export function saveCurationPostsCache(posts: SteemPost[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_CURATION_CACHE, JSON.stringify(posts.slice(0, 50)));
  } catch (e) {
    console.debug('Failed to persist curation posts cache:', e);
  }
}

export function clearCurationPostsCache(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY_CURATION_CACHE);
  } catch {
    // ignore
  }
}
