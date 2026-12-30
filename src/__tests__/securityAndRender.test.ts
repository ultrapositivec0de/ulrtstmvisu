import { describe, expect, it } from 'vitest';
import {
  escapeHtml,
  getSafeHttpHref,
  isSafeHttpUrl,
  isSafeImageUrl,
  isSafeLinkHref,
} from '../utils/urlSafety';
import { sanitizeHtmlSafe } from '../utils/markdownParser';
import { renderReaderContent } from '../utils/reader/renderReaderContent';

describe('urlSafety', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&</a>`)).toBe(
      '&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;',
    );
  });

  it('validates HTTP/HTTPS URLs and rejects unsafe schemes', () => {
    expect(isSafeHttpUrl('https://steemit.com/@alice')).toBe(true);
    expect(isSafeHttpUrl('http://example.com')).toBe(true);
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(getSafeHttpHref('javascript:void(0)')).toBeUndefined();
    expect(getSafeHttpHref(' https://example.com ')).toBe('https://example.com');
  });

  it('validates link hrefs and image URLs strictly', () => {
    expect(isSafeLinkHref('/post/123')).toBe(true);
    expect(isSafeLinkHref('#section-1')).toBe(true);
    expect(isSafeLinkHref('mailto:test@example.com')).toBe(true);
    expect(isSafeLinkHref('javascript:alert(1)')).toBe(false);
    expect(isSafeLinkHref('vbscript:msgbox(1)')).toBe(false);

    expect(isSafeImageUrl('https://cdn.steemitimages.com/pic.png')).toBe(true);
    expect(isSafeImageUrl('data:image/png;base64,AAAA')).toBe(true);
    expect(isSafeImageUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isSafeImageUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('sanitizeHtmlSafe & renderReaderContent', () => {
  it('strips scripts, inline event handlers, and javascript: URLs', () => {
    const dirty =
      '<p onclick="alert(1)">Hello</p>' +
      '<script>window.hacked = true;</script>' +
      '<img src="x" onerror="alert(2)">' +
      '<a href="javascript:alert(3)" target="_blank">Bad link</a>' +
      '<a href="https://example.com" target="_blank">Good link</a>';

    const clean = sanitizeHtmlSafe(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onclick=');
    expect(clean).not.toContain('onerror=');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('rel="noopener noreferrer"');
    expect(clean).toContain('referrerpolicy="no-referrer"');
    expect(clean).toContain('Hello');
    expect(clean).toContain('Good link');
  });

  it('sanitizes dangerous inline styles and prefixes arbitrary id attributes', () => {
    const dirty =
      '<div id="main-header" style="position: fixed; color: red; background-image: url(https://evil.test/x.png);">text</div>';
    const clean = sanitizeHtmlSafe(dirty);
    expect(clean).not.toContain('position:');
    expect(clean).not.toContain('url(');
    expect(clean).toContain('color: red');
    expect(clean).toContain('id="post-id-main-header"');
  });

  it('blocks images when loadImages is false and shows placeholder', () => {
    const html = renderReaderContent({
      body: 'Intro\n\n![alt](https://example.com/photo.jpg)\n\nOutro',
      permlink: 'test-post',
      loadImages: false,
      revealedImages: new Set(),
      blockedPlaceholderText: 'Image blocked (data saver)',
    });

    expect(html).not.toContain('<img');
    expect(html).toContain('image-blocked-placeholder');
    expect(html).toContain('Image blocked (data saver)');
  });

  it('renders safe images with referrerpolicy="no-referrer" when allowed or revealed', () => {
    const html = renderReaderContent({
      body: '![alt](https://example.com/photo.jpg)',
      permlink: 'revealed-post',
      loadImages: false,
      revealedImages: new Set(['revealed-post']),
      blockedPlaceholderText: 'Blocked',
    });

    expect(html).toContain('<img');
    expect(html).toContain('referrerpolicy="no-referrer"');
    expect(html).not.toContain('image-blocked-placeholder');
  });
});
