import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { DOM_PURIFY_CONFIG, replaceMarkdownImagesInsideHtmlBlocks } from '../markdownParser';
import { enhanceCodeBlocksInHtml } from '../postFormatting';
import { convertBareImageUrlsToMarkdown } from '../../lib/editorSync';

interface RenderReaderContentOptions {
  body: string;
  permlink?: string;
  loadImages: boolean;
  revealedImages: Set<string>;
  blockedPlaceholderText: string;
}

export function renderReaderContent({
  body,
  permlink,
  loadImages,
  revealedImages,
  blockedPlaceholderText,
}: RenderReaderContentOptions): string {
  if (!body) return '';
  if (!marked || !DOMPurify) return body;

  let normalized = convertBareImageUrlsToMarkdown(body.replace(/\r\n/g, '\n'));
  normalized = normalized.replace(
    /(<div[^>]*class=["'][^"']*pull-(?:left|right)[^"']*["'][^>]*>)([\s\S]*?)(<\/div>)/gi,
    (_m, open, htmlContent, close) => open + replaceMarkdownImagesInsideHtmlBlocks(htmlContent) + close
  );
  normalized = normalized.replace(
    /(<center[^>]*>)([\s\S]*?)(<\/center>)/gi,
    (_m, open, htmlContent, close) => open + replaceMarkdownImagesInsideHtmlBlocks(htmlContent) + close
  );

  let html = marked.parse(normalized, { breaks: true, gfm: true, async: false }) as string;

  const shouldLoadImages = loadImages || Boolean(permlink && revealedImages.has(permlink));
  if (!shouldLoadImages) {
    html = html.replace(
      /<img[^>]*>/g,
      `<div class="image-blocked-placeholder">${blockedPlaceholderText}</div>`
    );
  }

  html = html.replace(/<img /g, '<img referrerpolicy="no-referrer" ');
  const sanitized = DOMPurify.sanitize(html, DOM_PURIFY_CONFIG as any) as unknown as string;
  return enhanceCodeBlocksInHtml(sanitized);
}
