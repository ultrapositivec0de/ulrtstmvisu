export type CheckSeverity = 'pass' | 'warn' | 'fail';

export interface TagValidationResult {
  valid: boolean;
  tags: string[];
  invalidTags: string[];
  uppercaseTags: string[];
  duplicateTags: string[];
  tooManyTags: boolean;
  missingTags: boolean;
  invalidFirstTag: boolean;
  maxAllowed: number;
}

export interface LinkValidationItem {
  url: string;
  validSyntax: boolean;
  isHttps: boolean;
  reason?: 'syntax' | 'insecure_protocol' | 'http';
}

export interface ImageProbeItem {
  url: string;
  status: 'pending' | 'ok' | 'broken';
  width?: number;
  height?: number;
}

export interface PostPreflightSummary {
  hasTitle: boolean;
  hasBody: boolean;
  hasCoverImage: boolean;
  images: string[];
  links: LinkValidationItem[];
  invalidLinks: LinkValidationItem[];
  httpLinks: LinkValidationItem[];
  tagValidation: TagValidationResult;
  hasBlockingErrors: boolean;
  hasWarnings: boolean;
}

const MAX_STEEM_TAGS = 8;
const STEEM_TAG_REGEX = /^[a-z0-9-]+$/;
const STEEM_FIRST_TAG_REGEX = /^[a-z][a-z0-9-]*$/;

export function validateSteemTags(rawTagsInput: string): TagValidationResult {
  const tokens = (rawTagsInput || '')
    .split(/[\s,]+/)
    .map((s) => s.trim().replace(/^#/, ''))
    .filter(Boolean);

  const missingTags = tokens.length === 0;
  const tooManyTags = tokens.length > MAX_STEEM_TAGS;

  const seen = new Set<string>();
  const duplicateSet = new Set<string>();
  const uppercaseTags: string[] = [];
  const invalidTags: string[] = [];

  tokens.forEach((tag) => {
    const lower = tag.toLowerCase();
    if (tag !== lower) {
      uppercaseTags.push(tag);
    }
    if (seen.has(lower)) {
      duplicateSet.add(lower);
    } else {
      seen.add(lower);
    }
    if (!STEEM_TAG_REGEX.test(tag) || tag.startsWith('-') || tag.endsWith('-') || tag.includes('--') || tag.length > 24) {
      invalidTags.push(tag);
    }
  });

  const firstTag = tokens[0] || '';
  const invalidFirstTag =
    Boolean(firstTag) &&
    (!STEEM_FIRST_TAG_REGEX.test(firstTag) || firstTag.endsWith('-') || firstTag.length > 24);

  const valid =
    !missingTags &&
    !tooManyTags &&
    uppercaseTags.length === 0 &&
    invalidTags.length === 0 &&
    !invalidFirstTag;

  return {
    valid,
    tags: tokens,
    invalidTags: Array.from(new Set(invalidTags)),
    uppercaseTags: Array.from(new Set(uppercaseTags)),
    duplicateTags: Array.from(duplicateSet),
    tooManyTags,
    missingTags,
    invalidFirstTag,
    maxAllowed: MAX_STEEM_TAGS,
  };
}

export function extractPostImagesAndLinks(markdown: string): {
  images: string[];
  externalUrls: string[];
} {
  const imageSet = new Set<string>();
  const linkSet = new Set<string>();
  const source = markdown || '';

  // 1. Markdown images: ![alt](url "title")
  const mdImageRegex = /!\[[^\]]*\]\(\s*<?([^\s)>"]+)>?(?:\s+["'][^"']*["'])?\s*\)/g;
  let match: RegExpExecArray | null;
  while ((match = mdImageRegex.exec(source)) !== null) {
    if (match[1]) imageSet.add(match[1].trim());
  }

  // 2. HTML <img src="...">
  const htmlImgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  while ((match = htmlImgRegex.exec(source)) !== null) {
    if (match[1]) imageSet.add(match[1].trim());
  }

  // 3. Markdown links (non-image): [label](url)
  const mdLinkRegex = /(?<!!)\[[^\]]+\]\(\s*<?([^\s)>"]+)>?(?:\s+["'][^"']*["'])?\s*\)/g;
  while ((match = mdLinkRegex.exec(source)) !== null) {
    if (match[1]) linkSet.add(match[1].trim());
  }

  // 4. HTML <a href="...">
  const htmlLinkRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>/gi;
  while ((match = htmlLinkRegex.exec(source)) !== null) {
    if (match[1]) linkSet.add(match[1].trim());
  }

  // 5. Bare URLs
  const bareUrlRegex = /(?<![("'=])(https?:\/\/[^\s<>"')\]]+)/gi;
  while ((match = bareUrlRegex.exec(source)) !== null) {
    const cleanUrl = match[1].replace(/[.,;:!?]+$/, '').trim();
    if (!cleanUrl) continue;
    if (/\.(?:png|jpe?g|gif|webp|avif|svg)(?:[?#].*)?$/i.test(cleanUrl)) {
      imageSet.add(cleanUrl);
    } else if (!imageSet.has(cleanUrl)) {
      linkSet.add(cleanUrl);
    }
  }

  return {
    images: Array.from(imageSet),
    externalUrls: Array.from(linkSet).filter((u) => !imageSet.has(u)),
  };
}

export function validateExternalUrls(urls: string[]): LinkValidationItem[] {
  return urls.map((rawUrl) => {
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      return { url: rawUrl, validSyntax: true, isHttps: true };
    }

    const lower = trimmed.toLowerCase();
    if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
      return { url: rawUrl, validSyntax: false, isHttps: false, reason: 'insecure_protocol' };
    }

    try {
      const parsed = new URL(trimmed);
      const isHttp = parsed.protocol === 'http:';
      const isHttps = parsed.protocol === 'https:';
      if (!isHttp && !isHttps) {
        return { url: rawUrl, validSyntax: false, isHttps: false, reason: 'insecure_protocol' };
      }
      if (!parsed.hostname || !parsed.hostname.includes('.')) {
        return { url: rawUrl, validSyntax: false, isHttps, reason: 'syntax' };
      }
      return {
        url: rawUrl,
        validSyntax: true,
        isHttps,
        reason: isHttp ? 'http' : undefined,
      };
    } catch {
      return { url: rawUrl, validSyntax: false, isHttps: false, reason: 'syntax' };
    }
  });
}

/**
 * Non-CORS DOM Image probe: checks whether an image URL loads cleanly in browser/WebView.
 */
export function probeImageUrl(url: string, timeoutMs = 5500): Promise<ImageProbeItem> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve({ url, status: 'ok' });
      return;
    }

    if (!/^https?:\/\//i.test(url.trim())) {
      resolve({ url, status: 'broken' });
      return;
    }

    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      img.onload = null;
      img.onerror = null;
      resolve({ url, status: 'broken' });
    }, timeoutMs);

    img.onload = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        url,
        status: 'ok',
        width: img.naturalWidth || undefined,
        height: img.naturalHeight || undefined,
      });
    };

    img.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ url, status: 'broken' });
    };

    img.src = url;
  });
}

export function inspectPostPreflight(params: {
  title: string;
  body: string;
  tags: string;
}): PostPreflightSummary {
  const hasTitle = Boolean((params.title || '').trim());
  const strippedBody = (params.body || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  const hasBody = strippedBody.length > 0;

  const tagValidation = validateSteemTags(params.tags);
  const { images, externalUrls } = extractPostImagesAndLinks(params.body || '');
  const links = validateExternalUrls(externalUrls);
  const invalidLinks = links.filter((l) => !l.validSyntax);
  const httpLinks = links.filter((l) => l.validSyntax && !l.isHttps);
  const hasCoverImage = images.length > 0;

  const hasBlockingErrors =
    !hasTitle ||
    !hasBody ||
    !tagValidation.valid ||
    invalidLinks.length > 0;

  const hasWarnings =
    !hasCoverImage ||
    tagValidation.duplicateTags.length > 0 ||
    httpLinks.length > 0;

  return {
    hasTitle,
    hasBody,
    hasCoverImage,
    images,
    links,
    invalidLinks,
    httpLinks,
    tagValidation,
    hasBlockingErrors,
    hasWarnings,
  };
}
