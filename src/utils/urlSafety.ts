const SAFE_HTTP_PROTOCOLS = new Set(['https:', 'http:']);
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpe?g|gif|webp|avif);/i;
const SAFE_RELATIVE_URL_RE = /^(?:\/(?!\/)|\.\/|\.\.\/|#|\?)/;

export function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isSafeHttpUrl(rawUrl: string | null | undefined): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return SAFE_HTTP_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

export function getSafeHttpHref(rawUrl: string | null | undefined): string | undefined {
  if (!isSafeHttpUrl(rawUrl)) return undefined;
  return (rawUrl as string).trim();
}

export function isSafeLinkHref(rawUrl: string | null | undefined): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (SAFE_RELATIVE_URL_RE.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return SAFE_HTTP_PROTOCOLS.has(parsed.protocol) || parsed.protocol === 'mailto:';
  } catch {
    // Reject scheme-like values that failed URL parsing (e.g. malformed javascript:)
    return !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  }
}

export function isSafeImageUrl(
  rawUrl: string | null | undefined,
  options?: { allowBlob?: boolean; allowDataImage?: boolean },
): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;

  const allowBlob = options?.allowBlob ?? true;
  const allowDataImage = options?.allowDataImage ?? true;

  if (SAFE_RELATIVE_URL_RE.test(trimmed)) return true;
  if (allowDataImage && SAFE_DATA_IMAGE_RE.test(trimmed)) return true;

  try {
    const parsed = new URL(trimmed);
    if (SAFE_HTTP_PROTOCOLS.has(parsed.protocol)) return true;
    if (allowBlob && parsed.protocol === 'blob:') return true;
    return false;
  } catch {
    return !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  }
}
