import { ReaderConfig, SteemPost } from '../../types';

export const SUPPORTED_POST_LANGUAGES = [
  { code: 'uk', label: 'UA / UK' },
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
  { code: 'ko', label: 'KO' },
] as const;

export function parseAuthorListInput(raw: string): string[] {
  return Array.from(
    new Set(
      (raw || '')
        .split(/[\s,;]+/)
        .map((s) => s.trim().replace(/^@+/, '').toLowerCase())
        .filter(Boolean),
    ),
  );
}

export function extractPostMetadata(post: SteemPost): Record<string, any> {
  if (!post.json_metadata) return {};
  try {
    const parsed =
      typeof post.json_metadata === 'string'
        ? JSON.parse(post.json_metadata)
        : post.json_metadata;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getAllPostTagsLower(post: SteemPost): string[] {
  const tags = new Set<string>();
  if (post.category) tags.add(String(post.category).trim().toLowerCase());
  if (post.parent_permlink && !post.parent_author) {
    tags.add(String(post.parent_permlink).trim().toLowerCase());
  }
  const meta = extractPostMetadata(post);
  if (Array.isArray(meta.tags)) {
    for (const t of meta.tags) {
      if (typeof t === 'string' && t.trim()) {
        tags.add(t.trim().replace(/^#+/, '').toLowerCase());
      }
    }
  }
  return Array.from(tags);
}

export function detectPostLanguage(post: SteemPost): string {
  const meta = extractPostMetadata(post);
  const rawMetaLang =
    (typeof meta.language === 'string' && meta.language) ||
    (typeof meta.lang === 'string' && meta.lang) ||
    '';
  const normalizedMetaLang = rawMetaLang.trim().toLowerCase().slice(0, 2);
  if (['uk', 'ua', 'en', 'es', 'ko', 'ru'].includes(normalizedMetaLang)) {
    return normalizedMetaLang === 'ua' ? 'uk' : normalizedMetaLang;
  }

  const tags = getAllPostTagsLower(post);
  if (tags.some((t) => ['ukraine', 'steem-ua', 'ua', 'hive-145157', 'ukraine-steem'].includes(t))) {
    return 'uk';
  }
  if (tags.some((t) => ['kr', 'korea', 'hive-111111', 'korean', 'sct'].includes(t))) {
    return 'ko';
  }
  if (
    tags.some((t) =>
      ['spanish', 'es', 'venezuela', 'colombia', 'hive-193637', 'hive-113376', 'cervantes'].includes(t),
    )
  ) {
    return 'es';
  }

  const sample = `${post.title || ''} ${(post.body || '').slice(0, 600)}`.replace(/https?:\/\/\S+/g, ' ');
  if (/[іїєґІЇЄҐ]/.test(sample)) return 'uk';
  if (/[\uAC00-\uD7AF\u1100-\u11FF]/.test(sample)) return 'ko';
  if (/[ñáéíóúüÑÁÉÍÓÚÜ¿¡]/.test(sample)) return 'es';
  if (/[а-яА-ЯёЁ]/.test(sample)) return 'ru';
  if (/[a-zA-Z]/.test(sample)) return 'en';

  return 'other';
}

export function postMatchesLanguageFilter(post: SteemPost, languages?: string[]): boolean {
  if (!languages || languages.length === 0) return true;
  const detected = detectPostLanguage(post);
  return languages.includes(detected);
}

export function postMatchesCommunityFilter(post: SteemPost, communityTag?: string): boolean {
  const clean = (communityTag || '').trim().replace(/^[#@]+/, '').toLowerCase();
  if (!clean) return true;
  return getAllPostTagsLower(post).some((t) => t === clean || t.includes(clean));
}

export function applyPriorityAuthorsOrder(
  posts: SteemPost[],
  config: ReaderConfig,
): SteemPost[] {
  const priority = new Set((config.priorityAuthors || []).map((a) => a.toLowerCase()));
  if (priority.size === 0) return posts;

  const filtered = config.onlyPriorityAuthors
    ? posts.filter((p) => priority.has((p.author || '').toLowerCase()))
    : posts;

  if (config.onlyPriorityAuthors) return filtered;

  const priorityPosts: SteemPost[] = [];
  const otherPosts: SteemPost[] = [];
  for (const p of filtered) {
    if (priority.has((p.author || '').toLowerCase())) {
      priorityPosts.push(p);
    } else {
      otherPosts.push(p);
    }
  }
  return [...priorityPosts, ...otherPosts];
}

export interface MuteListJsonPayload {
  version: number;
  type: 'steem_mute_list';
  exportedAt: string;
  sourceUser?: string;
  users: string[];
}

export function buildMuteListJsonPayload(
  users: string[],
  sourceUser?: string | null,
): string {
  const normalized = Array.from(
    new Set(
      (users || [])
        .map((u) => (u || '').trim().replace(/^@+/, '').toLowerCase())
        .filter(Boolean),
    ),
  ).sort();

  const payload: MuteListJsonPayload = {
    version: 1,
    type: 'steem_mute_list',
    exportedAt: new Date().toISOString(),
    ...(sourceUser ? { sourceUser: sourceUser.replace(/^@+/, '').toLowerCase() } : {}),
    users: normalized,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseMuteListJson(rawJson: string): string[] {
  const parsed = JSON.parse(rawJson);
  let rawUsers: unknown[];

  if (Array.isArray(parsed)) {
    rawUsers = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.users)) {
      rawUsers = obj.users;
    } else if (Array.isArray(obj.blackList)) {
      rawUsers = obj.blackList;
    } else if (Array.isArray(obj.muted)) {
      rawUsers = obj.muted;
    } else {
      throw new Error('Invalid mute list JSON structure');
    }
  } else {
    throw new Error('Invalid mute list JSON format');
  }

  return Array.from(
    new Set(
      rawUsers
        .filter((u): u is string => typeof u === 'string')
        .map((u) => u.trim().replace(/^@+/, '').toLowerCase())
        .filter((u) => /^[a-z0-9.-]{3,16}$/.test(u)),
    ),
  );
}
