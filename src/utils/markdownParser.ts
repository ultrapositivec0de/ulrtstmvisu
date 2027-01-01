import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { convertBareImageUrlsToMarkdown } from '../lib/editorSync';
import { escapeHtml, isSafeImageUrl, isSafeLinkHref } from './urlSafety';

export const DOM_PURIFY_CONFIG = {
  ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a', 'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'input', 'blockquote', 'pre', 'code', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'img', 'hr', 'br', 'span', 'strike', 'del', 's', 'sup', 'sub', 'center', 'details', 'summary'],
  ALLOWED_ATTR: ['href', 'src', 'data-canonical-src', 'data-block-sep', 'alt', 'class', 'className', 'style', 'title', 'target', 'rel', 'referrerpolicy', 'id', 'open', 'type', 'checked', 'disabled', 'align'],
  ADD_CLASSES: {
    div: ['pull-left', 'pull-right', 'text-justify', 'text-left', 'text-right', 'text-center', 'clearfix', 'phishy', 'text-blue', 'text-green', 'steem-code-scroll'],
    p: ['pull-left', 'pull-right', 'text-justify', 'text-left', 'text-right', 'text-center', 'clearfix', 'phishy', 'text-blue', 'text-green'],
    span: ['phishy', 'text-blue', 'text-green', 'steem-code-lang', 'steem-code-meta', 'steem-code-toggle-hint'],
    img: ['pull-left', 'pull-right', 'text-justify', 'text-left', 'text-right', 'text-center'],
    details: ['steem-code-block'],
    summary: ['steem-code-summary']
  }
};

const ALLOWED_INLINE_STYLE_PROPS = new Set([
  'width', 'height', 'max-width', 'max-height', 'min-width', 'min-height',
  'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'text-align', 'vertical-align', 'color', 'background-color',
  'font-size', 'font-weight', 'font-style', 'font-family',
  'line-height', 'letter-spacing', 'text-decoration',
  'border', 'border-top', 'border-right', 'border-bottom', 'border-left',
  'border-color', 'border-width', 'border-style', 'border-collapse', 'border-radius',
  'float', 'clear',
]);

const UNSAFE_STYLE_VALUE_RE = /(url\s*\(|expression\s*\(|javascript:|vbscript:|@import|behavior\s*:|-moz-binding)/i;

function sanitizeInlineStyleValue(rawStyle: string): string {
  if (!rawStyle) return '';
  const safeDeclarations: string[] = [];
  for (const decl of rawStyle.split(';')) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx <= 0) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!prop || !val) continue;
    if (!ALLOWED_INLINE_STYLE_PROPS.has(prop)) continue;
    if (UNSAFE_STYLE_VALUE_RE.test(val)) continue;
    safeDeclarations.push(`${prop}: ${val}`);
  }
  return safeDeclarations.join('; ');
}

const hookedPurifyInstances = new WeakSet<object>();

function getPurifyInstance(): typeof DOMPurify | null {
  if (!DOMPurify) return null;
  const candidate = (DOMPurify as any).sanitize
    ? DOMPurify
    : (typeof (DOMPurify as any) === 'function'
      ? (DOMPurify as any)(typeof window !== 'undefined' ? window : undefined)
      : null);

  if (!candidate || typeof candidate.sanitize !== 'function') return null;

  if (!hookedPurifyInstances.has(candidate) && typeof candidate.addHook === 'function') {
    hookedPurifyInstances.add(candidate);

    candidate.addHook('uponSanitizeAttribute', (_node: Element, data: { attrName: string; attrValue: string; keepAttr: boolean }) => {
      const attrName = (data.attrName || '').toLowerCase();
      if (attrName === 'style') {
        const cleaned = sanitizeInlineStyleValue(data.attrValue || '');
        if (!cleaned) {
          data.keepAttr = false;
        } else {
          data.attrValue = cleaned;
        }
      } else if (attrName === 'id') {
        const cleanId = (data.attrValue || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
        if (!cleanId) {
          data.keepAttr = false;
        } else if (cleanId.startsWith('heading-') || cleanId.startsWith('post-id-')) {
          data.attrValue = cleanId;
        } else {
          data.attrValue = `post-id-${cleanId}`;
        }
      }
    });

    candidate.addHook('afterSanitizeAttributes', (node: Element) => {
      const tag = (node.tagName || '').toUpperCase();
      if (tag === 'A') {
        const href = node.getAttribute('href');
        if (href && !isSafeLinkHref(href)) {
          node.removeAttribute('href');
        }
        if (node.getAttribute('target') === '_blank') {
          node.setAttribute('rel', 'noopener noreferrer');
        }
      } else if (tag === 'IMG') {
        const src = node.getAttribute('src');
        if (src && !isSafeImageUrl(src)) {
          node.removeAttribute('src');
        }
        const canonical = node.getAttribute('data-canonical-src');
        if (canonical && !isSafeImageUrl(canonical)) {
          node.removeAttribute('data-canonical-src');
        }
        node.setAttribute('referrerpolicy', 'no-referrer');
      }
    });
  }

  return candidate;
}

export function sanitizeHtmlSafe(html: string): string {
  if (!html) return '';
  const purify = getPurifyInstance();
  if (!purify) {
    return escapeHtml(html);
  }
  return purify.sanitize(html, DOM_PURIFY_CONFIG as any) as unknown as string;
}

function sanitizeTaskListCheckboxesOnly(html: string): string {
  if (!html || !html.toLowerCase().includes('<input')) return html;
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<input\b[^>]*>/gi, (tag) => (/type\s*=\s*["']?checkbox["']?/i.test(tag) ? tag : ''));
  }
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  doc.body.querySelectorAll('input').forEach((inputEl) => {
    const type = (inputEl.getAttribute('type') || '').toLowerCase();
    const inListItem = Boolean(inputEl.closest('li'));
    if (type !== 'checkbox' || !inListItem) {
      inputEl.remove();
    }
  });
  return doc.body.innerHTML;
}

function preventAccidentalSetextHr(text: string): string {
  const lines = text.split('\n');
  const out: string[] = [];
  let inFence = false;
  let fenceChar = '';
  let inFrontmatter = lines.length > 1 && lines[0].trim() === '---';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (inFrontmatter) {
      out.push(line);
      if (i > 0 && line.trim() === '---') {
        inFrontmatter = false;
      }
      continue;
    }

    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const ch = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = ch;
      } else if (ch === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      out.push(line);
      continue;
    }

    if (!inFence && i > 0) {
      const quoteMatch = line.match(/^(\s*(?:>\s*)*)/);
      const qPrefix = quoteMatch ? quoteMatch[1] : '';
      const content = line.slice(qPrefix.length);
      const isDashHr = /^ {0,3}-{3,}\s*$/.test(content);

      if (isDashHr) {
        const prevLine = out[out.length - 1] ?? '';
        const prevQuoteMatch = prevLine.match(/^(\s*(?:>\s*)*)/);
        const prevQPrefix = prevQuoteMatch ? prevQuoteMatch[1] : '';
        const prevContent = prevLine.slice(prevQPrefix.length);
        const prevIsBlank = prevContent.trim() === '';
        const prevIsFence = /^\s*(```+|~~~+)/.test(prevContent);
        const prevIsHr = /^ {0,3}(-{3,}|_{3,}|\*{3,})\s*$/.test(prevContent);
        const prevIsHeading = /^\s*#{1,6}\s+/.test(prevContent);
        const prevIsTable = prevContent.includes('|');

        if (!prevIsBlank && !prevIsFence && !prevIsHr && !prevIsHeading && !prevIsTable) {
          out.push(qPrefix ? qPrefix.trimEnd() : '');
        }
      }
    }

    out.push(line);
  }

  return out.join('\n');
}

export function replaceMarkdownImagesInsideHtmlBlocks(htmlContent: string): string {
  if (!htmlContent || !htmlContent.includes('![')) return htmlContent;
  return htmlContent.replace(
    /!\[([^\]]*)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"([^"]*)")?\)/g,
    (_m, alt, url, title) => {
      const safeAlt = String(alt || '').replace(/"/g, '&quot;');
      const safeSrc = String(url || '').replace(/"/g, '&quot;');
      if (title) {
        const safeTitle = String(title).replace(/"/g, '&quot;');
        return `<img src="${safeSrc}" alt="${safeAlt}" title="${safeTitle}">`;
      }
      return `<img src="${safeSrc}" alt="${safeAlt}">`;
    }
  );
}

export const getMarked = () => {
  // In modern marked (v4+), we should use marked.use()
  if (marked && (marked as any).use) {
    (marked as any).use({
      breaks: true,
      gfm: true,
      mangle: false,
      headerIds: false
    });
  } else if (marked && (marked as any).setOptions) {
    (marked as any).setOptions({
      breaks: true,
      gfm: true
    });
  }

  return {
    parse: async (text: string) => {
      if (!marked || !marked.parse) return text;
      try {
        // Normalize line endings
        let normalizedText = text.replace(/\r\n/g, '\n');

        // Prevent non-table text from being merged into preceding tables (standalone and inside blockquotes)
        const strictTableLines = [];
        const lines = normalizedText.split('\n');
        let inTable = false;
        let tableQuotePrefix = '';
        
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          const quoteMatch = line.match(/^(\s*(?:>\s*)+)/);
          const prefix = quoteMatch ? quoteMatch[1] : '';
          const content = line.slice(prefix.length);

          const isSeparator = /^[\s|:-]+$/.test(content) && content.includes('-') && content.includes('|');
          
          if (isSeparator && i > 0) {
            const prevLine = lines[i - 1];
            const prevQuoteMatch = prevLine.match(/^(\s*(?:>\s*)+)/);
            const prevPrefix = prevQuoteMatch ? prevQuoteMatch[1] : '';
            const prevContent = prevLine.slice(prevPrefix.length);

            if (prevContent.includes('|')) {
              inTable = true;
              tableQuotePrefix = prefix;
              strictTableLines.push(line);
              continue;
            }
          }
          
          if (inTable) {
            if (content.trim() === '') {
              inTable = false;
              tableQuotePrefix = '';
            } else if (!content.includes('|')) {
              // Table ended inside quote or standalone, insert empty separator line to prevent lazy merge
              strictTableLines.push(tableQuotePrefix ? tableQuotePrefix.trimEnd() : '');
              inTable = false;
              tableQuotePrefix = '';
            }
          }
          
          strictTableLines.push(line);
        }
        normalizedText = preventAccidentalSetextHr(strictTableLines.join('\n'));

        // Preserve consecutive blank lines (3 or more newlines) outside of code blocks (single source of truth)
        normalizedText = normalizedText.replace(/(```[\s\S]*?```|`[^`\n]*`)|(\n{3,})/g, (match, code, newlines) => {
          if (code) return code;
          const count = newlines.length - 2;
          return '\n\n' + Array(count).fill('<p class="editor-blank-line"><br></p>').join('\n\n') + '\n\n';
        });

        // Prevent distinct list blocks separated by blank lines from merging into a single list in a single O(n) pass
        normalizedText = normalizedText.replace(
          /(```[\s\S]*?```|`[^`\n]*`)|((?:^|\n)[\t ]*(?:[-*+]|\d+\.)[^\n]+)(?=\n[ \t]*\n[\t ]*(?:[-*+]|\d+\.)[^\n]+)/g,
          (match, code, item1) => {
            if (code) return code;
            return `${item1}\n\n<div data-block-sep="true"></div>`;
          }
        );

        // Prevent distinct tables separated by blank lines from sticking together in a single O(n) pass
        normalizedText = normalizedText.replace(
          /(```[\s\S]*?```|`[^`\n]*`)|((?:(?:>\s*)*)\|[^\n]+\|)(?=\n(?:[ \t]*(?:>\s*)*\n)+(?:(?:>\s*)*)\|[^\n]+\|)/g,
          (match, code, row1) => {
            if (code) return code;
            const qMatch = row1.match(/^(\s*(?:>\s*)+)/);
            const prefix = qMatch ? qMatch[1] : '';
            return `${row1}\n${prefix}\n${prefix}<div data-block-sep="true"></div>`;
          }
        );

        let textWithImageMarkdown = convertBareImageUrlsToMarkdown(normalizedText);
        
        // Preprocess to convert markdown images inside pull-left/pull-right divs or center tags to <img> tags
        textWithImageMarkdown = textWithImageMarkdown.replace(/(<div[^>]*class="[^"]*pull-(?:left|right)[^"]*"[^>]*>)([\s\S]*?)(<\/div>)/gi, (_m, open, htmlContent, close) => {
          return open + replaceMarkdownImagesInsideHtmlBlocks(htmlContent) + close;
        });
        textWithImageMarkdown = textWithImageMarkdown.replace(/(<div[^>]*class='[^']*pull-(?:left|right)[^']*'[^>]*>)([\s\S]*?)(<\/div>)/gi, (_m, open, htmlContent, close) => {
          return open + replaceMarkdownImagesInsideHtmlBlocks(htmlContent) + close;
        });
        textWithImageMarkdown = textWithImageMarkdown.replace(/(<center[^>]*>)([\s\S]*?)(<\/center>)/gi, (_m, open, htmlContent, close) => {
          return open + replaceMarkdownImagesInsideHtmlBlocks(htmlContent) + close;
        });

        // marked.parse can be sync or async
        let html = await marked.parse(textWithImageMarkdown);
        
        // Map image titles representing alignment classes to actual class attributes
        html = html.replace(/<img([^>]*)title="([^"]+)"([^>]*)/gi, (m, p1, title, p2) => {
          if (['pull-left', 'pull-right', 'text-justify', 'text-left', 'text-right', 'text-center'].includes(title)) {
            const hasClass = p1.includes('class="') || p2.includes('class="');
            if (hasClass) {
              return m;
            } else {
              return `<img${p1}class="${title}" title="${title}"${p2}`;
            }
          }
          return m;
        });

        const sanitized = sanitizeHtmlSafe(html);
        return sanitizeTaskListCheckboxesOnly(sanitized);
      } catch (e) {
        console.error('Markdown parse error:', e);
        return escapeHtml(text);
      }
    }
  };
};

/**
 * Normalizes HTML for the visual WYSIWYG editor.
 * Mandate: <div class="phishy"> (as well as text-blue and text-green divs)
 * must ONLY exist in pure Markdown code. Inside the visual editor, they must ONLY be spans!
 */
export function normalizeHtmlForVisualEditor(html: string): string {
  if (!html || (!html.includes('phishy') && !html.includes('text-blue') && !html.includes('text-green'))) {
    return html;
  }
  try {
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
    const divs = doc.body.querySelectorAll('div.phishy, div.text-blue, div.text-green');
    divs.forEach((div) => {
      const cls = div.classList.contains('phishy')
        ? 'phishy'
        : div.classList.contains('text-blue')
        ? 'text-blue'
        : 'text-green';

      const paragraphs = Array.from(div.querySelectorAll(':scope > p'));
      if (paragraphs.length > 0) {
        paragraphs.forEach((p) => {
          const span = doc.createElement('span');
          span.className = cls;
          while (p.firstChild) {
            span.appendChild(p.firstChild);
          }
          p.appendChild(span);
          div.parentNode?.insertBefore(p, div);
        });
        div.parentNode?.removeChild(div);
      } else {
        const p = doc.createElement('p');
        const span = doc.createElement('span');
        span.className = cls;
        while (div.firstChild) {
          span.appendChild(div.firstChild);
        }
        p.appendChild(span);
        div.parentNode?.replaceChild(p, div);
      }
    });
    return doc.body.innerHTML;
  } catch (err) {
    console.warn('normalizeHtmlForVisualEditor error:', err);
    return html;
  }
}
