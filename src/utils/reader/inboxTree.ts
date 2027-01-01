import { ReaderConfig, SteemPost } from '../../types';

export function makeNodeKey(author: string, permlink: string): string {
  return `${author}/${permlink}`;
}

export function extractPlainExcerpt(body: string, maxLen = 180): string {
  if (!body) return '';
  const cleaned = body
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*`>_~|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen).trimEnd()}...`;
}

export function filterRepliesByConfig(
  items: SteemPost[],
  config: ReaderConfig,
  mutedUsers: string[],
): SteemPost[] {
  return items.filter((p) => {
    if (!p || !p.author || !p.permlink) return false;
    if (config.onlyWhitelist && config.whiteList.length > 0) {
      if (!config.whiteList.includes(p.author)) return false;
    } else if (config.blackList.includes(p.author)) {
      return false;
    }
    if (config.excludeMuted && mutedUsers.includes(p.author)) return false;
    return true;
  });
}

/**
 * Removes duplicates and excludes the parent node itself from its own child replies.
 */
export function stripDuplicateRootFromReplies(
  parentAuthor: string,
  parentPermlink: string,
  replies: SteemPost[],
): SteemPost[] {
  const parentKey = makeNodeKey(parentAuthor, parentPermlink);
  const seen = new Set<string>();
  const out: SteemPost[] = [];

  for (const r of replies) {
    if (!r || !r.author || !r.permlink) continue;
    const key = makeNodeKey(r.author, r.permlink);
    if (key === parentKey || seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

/**
 * Resolves the root discussion key ("root_author/root_permlink") for an inbox reply.
 * Prefers explicit root metadata from Steem APIs, then walks parentContext upward,
 * and finally falls back to the direct parent key.
 */
export function getReplyRootKey(
  reply: SteemPost,
  parentContext: Record<string, SteemPost>,
): { rootAuthor: string; rootPermlink: string; rootKey: string } {
  const ext = reply as SteemPost & { root_author?: string; root_permlink?: string };
  if (ext.root_author && ext.root_permlink) {
    return {
      rootAuthor: ext.root_author,
      rootPermlink: ext.root_permlink,
      rootKey: makeNodeKey(ext.root_author, ext.root_permlink),
    };
  }

  let curAuthor = reply.parent_author;
  let curPermlink = reply.parent_permlink;
  const visited = new Set<string>();

  while (curAuthor && curPermlink) {
    const key = makeNodeKey(curAuthor, curPermlink);
    if (visited.has(key)) break;
    visited.add(key);

    const node = parentContext[key];
    if (!node) break;

    if (!node.parent_author || !node.parent_permlink) {
      return {
        rootAuthor: node.author,
        rootPermlink: node.permlink,
        rootKey: makeNodeKey(node.author, node.permlink),
      };
    }

    curAuthor = node.parent_author;
    curPermlink = node.parent_permlink;
  }

  const fallbackAuthor = curAuthor || reply.parent_author || reply.author;
  const fallbackPermlink = curPermlink || reply.parent_permlink || reply.permlink;
  return {
    rootAuthor: fallbackAuthor,
    rootPermlink: fallbackPermlink,
    rootKey: makeNodeKey(fallbackAuthor, fallbackPermlink),
  };
}

/**
 * Walks parent pointers upward to build the full ancestor chain from root post down
 * to the direct parent of a given reply, with NO artificial depth limit and full cycle guard.
 */
export function buildAncestorChain(
  startAuthor: string,
  startPermlink: string,
  parentContext: Record<string, SteemPost>,
  discussionNodes: Record<string, SteemPost> = {},
): SteemPost[] {
  const chain: SteemPost[] = [];
  const visited = new Set<string>();
  let curAuthor = startAuthor;
  let curPermlink = startPermlink;

  while (curAuthor && curPermlink) {
    const key = makeNodeKey(curAuthor, curPermlink);
    if (visited.has(key)) break;
    visited.add(key);

    const node = discussionNodes[key] || parentContext[key];
    if (!node) break;

    chain.unshift(node);
    if (!node.parent_author || !node.parent_permlink) break;
    curAuthor = node.parent_author;
    curPermlink = node.parent_permlink;
  }

  return chain;
}

/**
 * Indexes all nodes in a discussion map by their parent key ("parent_author/parent_permlink")
 * sorted chronologically so recursive InboxThreadNode can render arbitrarily deep trees.
 */
export function buildDiscussionChildrenMap(
  nodesMap: Record<string, SteemPost>,
): Record<string, SteemPost[]> {
  const byParent: Record<string, SteemPost[]> = {};

  Object.values(nodesMap).forEach((node) => {
    if (!node || !node.parent_author || !node.parent_permlink) return;
    const parentKey = makeNodeKey(node.parent_author, node.parent_permlink);
    if (parentKey === makeNodeKey(node.author, node.permlink)) return;
    if (!byParent[parentKey]) {
      byParent[parentKey] = [];
    }
    byParent[parentKey].push(node);
  });

  Object.keys(byParent).forEach((k) => {
    byParent[k].sort(
      (a, b) => new Date(a.created).getTime() - new Date(b.created).getTime(),
    );
  });

  return byParent;
}

/**
 * Normalizes a bridge.get_discussion response (record of "author/permlink" -> SteemPost)
 * into a safe dictionary keyed by "author/permlink".
 */
export function normalizeDiscussionResponse(raw: unknown): Record<string, SteemPost> {
  const result: Record<string, SteemPost> = {};
  if (!raw || typeof raw !== 'object') return result;

  Object.values(raw as Record<string, SteemPost>).forEach((entry) => {
    if (entry && entry.author && entry.permlink) {
      result[makeNodeKey(entry.author, entry.permlink)] = entry;
    }
  });
  return result;
}
