import { getCanonicalImageUrl } from '../../../utils/postFormatting';

export type CachedImageSource = 'uploaded' | 'post_cache' | 'stock';

export interface CachedImageRecord {
  canonicalUrl: string;
  originalName: string;
  serverHashName: string;
  mimeType: string;
  byteSize: number;
  blob?: Blob | null;
  source: CachedImageSource;
  keepLink: boolean;
  exif?: string;
  createdAt: number;
  lastUsedAt: number;
}

export interface ImageCacheStats {
  totalRecords: number;
  blobCount: number;
  totalBytes: number;
  uploadedCount: number;
  uploadedBytes: number;
  postCacheCount: number;
  postCacheBytes: number;
  stockCount: number;
  stockBytes: number;
}

export const canonicalToObjectUrl = new Map<string, string>();
export const objectUrlToCanonical = new Map<string, string>();

export function emitImageCacheUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('steem-image-cache-updated'));
  }
}

export function extractFilenameFromUrl(url: string): string {
  const canonical = getCanonicalImageUrl(url);
  if (!canonical) return '';
  try {
    const parsed = new URL(canonical);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1] || '';
    if (!last || /^(?:DQm[A-Za-z0-9]{38,}|[A-Za-z0-9]{42,})$/.test(last)) {
      return '';
    }
    try {
      return decodeURIComponent(last);
    } catch {
      return last;
    }
  } catch {
    const clean = canonical.split('?')[0].split('#')[0];
    const parts = clean.split('/').filter(Boolean);
    const last = parts[parts.length - 1] || '';
    if (!last || /^(?:DQm[A-Za-z0-9]{38,}|[A-Za-z0-9]{42,})$/.test(last)) {
      return '';
    }
    try {
      return decodeURIComponent(last);
    } catch {
      return last;
    }
  }
}

export function extractServerHashName(url: string): string {
  const canonical = getCanonicalImageUrl(url);
  if (!canonical) return '';
  try {
    const parsed = new URL(canonical);
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length >= 2 && /^DQm|^[A-Za-z0-9]{20,}/.test(segments[segments.length - 2])) {
      let filePart = segments[segments.length - 1];
      try {
        filePart = decodeURIComponent(filePart);
      } catch {
        // keep encoded segment if malformed
      }
      return `${segments[segments.length - 2]}/${filePart}`;
    }
    const last = segments[segments.length - 1] || canonical;
    try {
      return decodeURIComponent(last);
    } catch {
      return last;
    }
  } catch {
    const clean = canonical.split('?')[0];
    const parts = clean.split('/').filter(Boolean);
    return parts[parts.length - 1] || clean;
  }
}

export function getBareSteemHashUrl(canonicalUrl: string): string | null {
  const match = canonicalUrl.match(
    /^(https?:\/\/(?:cdn\.)?steemitimages\.com\/(?:DQm[A-Za-z0-9]{38,}|[A-Za-z0-9]{42,}))\/[^/?#]+/i,
  );
  return match ? match[1] : null;
}

export function revokeObjectUrlForCanonical(canonicalUrl: string): void {
  const existing = canonicalToObjectUrl.get(canonicalUrl);
  if (existing) {
    objectUrlToCanonical.delete(existing);
    canonicalToObjectUrl.delete(canonicalUrl);
    try {
      URL.revokeObjectURL(existing);
    } catch {
      // ignore revoke errors
    }
  }
}

export function getOrCreateObjectUrl(canonicalUrl: string, blob: Blob): string {
  const existing = canonicalToObjectUrl.get(canonicalUrl);
  if (existing) return existing;
  const objUrl = URL.createObjectURL(blob);
  canonicalToObjectUrl.set(canonicalUrl, objUrl);
  objectUrlToCanonical.set(objUrl, canonicalUrl);
  return objUrl;
}

export function restoreCanonicalUrl(urlOrBlob: string): string {
  if (!urlOrBlob) return '';
  const trimmed = urlOrBlob.trim();
  const mapped = objectUrlToCanonical.get(trimmed);
  if (mapped) return getCanonicalImageUrl(mapped);
  return getCanonicalImageUrl(trimmed);
}

/**
 * Resolves the complete canonical HTTP(S) image URL from an <img> element,
 * preferring data-canonical-src and raw src attribute over cached blob: ObjectURLs,
 * and unwrapping resize proxy prefixes.
 */
export function resolveCanonicalImgFromElement(img: HTMLImageElement | null | undefined): string {
  if (!img) return '';
  const attrCanonical = img.getAttribute('data-canonical-src');
  const attrSrc = img.getAttribute('src');
  const candidates = [attrCanonical, attrSrc, img.currentSrc, img.src];
  for (const raw of candidates) {
    if (!raw) continue;
    const restored = restoreCanonicalUrl(raw);
    if (restored && !restored.startsWith('blob:') && !restored.startsWith('data:')) {
      return getCanonicalImageUrl(restored);
    }
  }
  const fallback = attrCanonical || attrSrc || img.src || '';
  return getCanonicalImageUrl(restoreCanonicalUrl(fallback));
}

/**
 * Guarantees that any cached blob: ObjectURL in Markdown/HTML is restored back to its
 * canonical HTTP(S) server URL before saving drafts, exporting files, or publishing.
 */
export function sanitizeContentImageUrls(content: string): string {
  if (!content) return '';
  let result = content;
  if (objectUrlToCanonical.size > 0 && result.includes('blob:')) {
    objectUrlToCanonical.forEach((canonical, objUrl) => {
      if (result.includes(objUrl)) {
        result = result.split(objUrl).join(canonical);
      }
    });
  }
  return result;
}

export function getCachedDisplayUrlSync(rawUrl: string): string {
  const canonical = restoreCanonicalUrl(rawUrl);
  return canonicalToObjectUrl.get(canonical) || rawUrl;
}
