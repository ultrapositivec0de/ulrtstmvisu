import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';
import type { SteemPost } from '../../types';

export const STORAGE_KEY_PINNED_POSTS = 'steem_pinned_posts_v1';
const IDB_PINNED_POSTS_FULL_KEY = 'steem_pinned_posts_full_v1';
const MAX_PINNED_POSTS = 50;
const INDEX_BODY_SNIPPET_LIMIT = 400;

interface CompactPinnedPostIndex {
  author: string;
  permlink: string;
  category: string;
  title: string;
  body: string;
  json_metadata: string;
  created: string;
  children: number;
  parent_author: string;
  parent_permlink: string;
  url?: string;
  pending_payout_value?: string;
}

function toCompactIndexEntry(post: SteemPost): CompactPinnedPostIndex {
  const rawBody = post.body || '';
  const bodySnippet =
    rawBody.length > INDEX_BODY_SNIPPET_LIMIT
      ? `${rawBody.slice(0, INDEX_BODY_SNIPPET_LIMIT)}...`
      : rawBody;
  return {
    author: post.author,
    permlink: post.permlink,
    category: post.category || '',
    title: post.title || '',
    body: bodySnippet,
    json_metadata: typeof post.json_metadata === 'string' ? post.json_metadata : '{}',
    created: post.created || '',
    children: Number(post.children || 0),
    parent_author: post.parent_author || '',
    parent_permlink: post.parent_permlink || '',
    ...(post.url ? { url: post.url } : {}),
    ...(post.pending_payout_value ? { pending_payout_value: post.pending_payout_value } : {}),
  };
}

function hydrateFromCompactEntry(entry: Partial<SteemPost>): SteemPost {
  return {
    author: entry.author || '',
    permlink: entry.permlink || '',
    category: entry.category || '',
    title: entry.title || '',
    body: entry.body || '',
    json_metadata: entry.json_metadata || '{}',
    created: entry.created || '',
    active_votes: Array.isArray(entry.active_votes) ? entry.active_votes : [],
    children: Number(entry.children || 0),
    parent_author: entry.parent_author || '',
    parent_permlink: entry.parent_permlink || '',
    ...(entry.url ? { url: entry.url } : {}),
    ...(entry.pending_payout_value ? { pending_payout_value: entry.pending_payout_value } : {}),
  };
}

export function loadInitialPinnedPostsIndex(): SteemPost[] {
  if (typeof localStorage === 'undefined') return [];
  const saved = localStorage.getItem(STORAGE_KEY_PINNED_POSTS);
  if (!saved) return [];
  try {
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.author === 'string' && typeof item.permlink === 'string')
      .slice(0, MAX_PINNED_POSTS)
      .map(hydrateFromCompactEntry);
  } catch {
    return [];
  }
}

export async function loadPinnedPostsFullFromDb(): Promise<SteemPost[] | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const stored = await idbGet<SteemPost[]>(IDB_PINNED_POSTS_FULL_KEY);
    if (Array.isArray(stored)) {
      return stored.slice(0, MAX_PINNED_POSTS);
    }
  } catch (e) {
    console.debug('Failed to read full pinned posts from IndexedDB:', e);
  }
  return null;
}

export function persistPinnedPosts(posts: SteemPost[]): void {
  const limited = posts.slice(0, MAX_PINNED_POSTS);
  if (typeof localStorage !== 'undefined') {
    try {
      const compactIndex = limited.map(toCompactIndexEntry);
      localStorage.setItem(STORAGE_KEY_PINNED_POSTS, JSON.stringify(compactIndex));
    } catch (e) {
      console.debug('Failed to save pinned posts index to localStorage:', e);
    }
  }

  if (typeof indexedDB !== 'undefined') {
    void idbSet(IDB_PINNED_POSTS_FULL_KEY, limited).catch((e) => {
      console.debug('Failed to save full pinned posts to IndexedDB:', e);
    });
  }
}

export function clearPersistedPinnedPosts(): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(STORAGE_KEY_PINNED_POSTS);
    } catch (e) {
      console.debug(e);
    }
  }
  if (typeof indexedDB !== 'undefined') {
    void idbDel(IDB_PINNED_POSTS_FULL_KEY).catch((e) => {
      console.debug('Failed to delete pinned posts from IndexedDB:', e);
    });
  }
}
