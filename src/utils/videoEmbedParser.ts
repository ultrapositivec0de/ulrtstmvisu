export type VideoProvider = 'youtube' | '3speak';

export interface ParsedVideoEmbed {
  provider: VideoProvider;
  videoId: string;
  author?: string;
  permlink?: string;
  startSeconds?: number;
  canonicalWatchUrl: string;
  embedUrl: string;
  previewImageUrl: string;
}

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const THREESPEAK_ID_RE = /^([a-z0-9][a-z0-9.-]{1,15})\/([a-z0-9-]+)$/i;

function parseYouTubeTimestamp(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().toLowerCase();
  if (/^\d+$/.test(trimmed)) {
    const val = Number(trimmed);
    return val > 0 ? val : undefined;
  }
  const match = trimmed.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  if (!match) return undefined;
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  const total = h * 3600 + m * 60 + s;
  return total > 0 ? total : undefined;
}

export function parseVideoEmbedUrl(rawInput: string): ParsedVideoEmbed | null {
  const raw = (rawInput || '').trim();
  if (!raw) return null;

  let candidate = raw;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./i, '').toLowerCase();

  // 1. YouTube & youtu.be & shorts & embed
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'youtu.be'
  ) {
    let videoId: string;
    const segments = url.pathname.split('/').filter(Boolean);

    if (host === 'youtu.be') {
      videoId = segments[0] || '';
    } else if (segments[0] === 'watch') {
      videoId = url.searchParams.get('v') || '';
    } else if (
      segments[0] === 'shorts' ||
      segments[0] === 'embed' ||
      segments[0] === 'live' ||
      segments[0] === 'v'
    ) {
      videoId = segments[1] || '';
    } else {
      videoId = url.searchParams.get('v') || '';
    }

    if (!YOUTUBE_ID_RE.test(videoId)) return null;

    const startSeconds = parseYouTubeTimestamp(
      url.searchParams.get('t') || url.searchParams.get('start')
    );
    const timeSuffix = startSeconds ? `&t=${startSeconds}s` : '';
    const canonicalWatchUrl = `https://www.youtube.com/watch?v=${videoId}${timeSuffix}`;
    const embedUrl = `https://www.youtube.com/embed/${videoId}${startSeconds ? `?start=${startSeconds}` : ''}`;
    const previewImageUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

    return {
      provider: 'youtube',
      videoId,
      startSeconds,
      canonicalWatchUrl,
      embedUrl,
      previewImageUrl,
    };
  }

  // 2. 3Speak (3speak.tv / 3speak.online / play.3speak.tv)
  if (
    host === '3speak.tv' ||
    host === '3speak.online' ||
    host === 'play.3speak.tv' ||
    host === '3speak.co'
  ) {
    const vParam = (url.searchParams.get('v') || '').trim();
    const match = vParam.match(THREESPEAK_ID_RE);
    if (!match) return null;

    const author = match[1].toLowerCase();
    const permlink = match[2];
    const videoId = `${author}/${permlink}`;
    const canonicalWatchUrl = `https://3speak.tv/watch?v=${videoId}`;
    const embedUrl = `https://3speak.tv/embed?v=${videoId}`;
    const previewImageUrl = `https://media.3speak.tv/${permlink}/thumbnail.png`;

    return {
      provider: '3speak',
      videoId,
      author,
      permlink,
      canonicalWatchUrl,
      embedUrl,
      previewImageUrl,
    };
  }

  return null;
}

export interface BuildVideoEmbedMarkupOptions {
  parsed: ParsedVideoEmbed;
  customTitle?: string;
  includePreview: boolean;
  bannerLabel: string;
  watchActionLabel: string;
}

function sanitizeInlineMarkdownText(text: string): string {
  return (text || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[[\]<>]/g, '')
    .trim();
}

export function buildVideoEmbedMarkup({
  parsed,
  customTitle,
  includePreview,
  bannerLabel,
  watchActionLabel,
}: BuildVideoEmbedMarkupOptions): string {
  const cleanTitle = sanitizeInlineMarkdownText(customTitle || '');

  if (includePreview) {
    const altLabel = cleanTitle || (parsed.provider === 'youtube' ? 'YouTube Video' : '3Speak Video');
    const titleCaption = cleanTitle
      ? `\n<sub>▶ **${cleanTitle}** · [${watchActionLabel}](${parsed.canonicalWatchUrl})</sub>`
      : `\n${parsed.canonicalWatchUrl}`;
    return `\n[![${altLabel}](${parsed.previewImageUrl})](${parsed.canonicalWatchUrl})${titleCaption}\n`;
  }

  // Strictly NO <img> tags or Markdown images ![...]() when preview loading is disabled
  const lines = [
    `> ▶ **${sanitizeInlineMarkdownText(bannerLabel)}**`,
  ];
  if (cleanTitle) {
    lines.push(`> **${cleanTitle}**`);
  }
  lines.push(`> [${sanitizeInlineMarkdownText(watchActionLabel)}](${parsed.canonicalWatchUrl})`);

  return `\n${lines.join('  \n')}\n`;
}
