/**
 * Utility functions for bidirectional synchronization between Markdown
 * state and HTML rich editor content, customized for Steem layout formats.
 */
import { restoreCanonicalUrl } from '../services/imageCacheDb';

function applyInlineFormat(inner: string, open: string, close: string): string {
  if (!inner) return '';
  // Split by newline to avoid stretching formatting tags across block elements/paragraphs
  const lines = inner.split('\n');
  const formattedLines = lines.map(line => {
    if (!line.trim()) {
      return line; // keep whitespace and empty lines as-is
    }
    // Extract leading and trailing whitespace
    const leadingMatch = line.match(/^(\s*)/);
    const trailingMatch = line.match(/(\s*)$/);
    const leading = leadingMatch ? leadingMatch[1] : '';
    const trailing = trailingMatch ? trailingMatch[1] : '';
    const core = line.substring(leading.length, line.length - trailing.length);
    
    if (!core) {
      return line;
    }
    return leading + open + core + close + trailing;
  });
  return formattedLines.join('\n');
}

export function htmlToMarkdown(html: string): string {
  if (!html) return '';
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const body = doc.body;

  // Pre-merge consecutive sibling elements with .phishy class
  const mergeAdjacentPhishy = (root: Element) => {
    const children = Array.from(root.children);
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      mergeAdjacentPhishy(child);
      if (child.classList?.contains('phishy')) {
        let next = child.nextElementSibling;
        while (next && next.classList?.contains('phishy')) {
          child.appendChild(document.createElement('br'));
          while (next.firstChild) {
            child.appendChild(next.firstChild);
          }
          const toRemove = next;
          next = next.nextElementSibling;
          toRemove.remove();
        }
      }
    }
  };
  mergeAdjacentPhishy(body);

  const convertNode = (node: Node, insideList = false, insideTable = false): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      let val = (node.nodeValue || '').replace(/\u200B/g, '');
      
      if (node.parentElement && !['pre', 'code'].includes(node.parentElement.tagName.toLowerCase())) {
        if (node.previousSibling && node.previousSibling.nodeName.toLowerCase() === 'br') {
          val = val.replace(/^\r?\n/, '');
        }
      }

      if (!val.trim()) {
        const parentTag = node.parentElement?.tagName.toLowerCase();
        if (parentTag && ['body', 'div', 'blockquote', 'center', 'ul', 'ol', 'table', 'tbody', 'thead', 'tr'].includes(parentTag)) {
          return '';
        }
      }
      return val;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return '';
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    let inner = '';
    el.childNodes.forEach(child => {
      inner += convertNode(child, insideList || tag === 'ul' || tag === 'ol', insideTable || tag === 'table');
    });

    const formatHeading = (level: number, text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return '';
      // Clean leading # if user typed them inside visual heading to avoid duplicated ###
      const cleaned = trimmed.replace(/^#+\s*/, '').trim();
      if (!cleaned) return '';
      const prefix = '#'.repeat(level);
      return `\n${prefix} ${cleaned}\n`;
    };

    switch (tag) {
      case 'h1': return formatHeading(1, inner);
      case 'h2': return formatHeading(2, inner);
      case 'h3': return formatHeading(3, inner);
      case 'h4': return formatHeading(4, inner);
      case 'h5': return formatHeading(5, inner);
      case 'h6': return formatHeading(6, inner);
      case 'strong':
      case 'b': return applyInlineFormat(inner, '**', '**');
      case 'em':
      case 'i': return applyInlineFormat(inner, '*', '*');
      case 'strike':
      case 'del':
      case 's': return applyInlineFormat(inner, '~~', '~~');
      case 'sub': return applyInlineFormat(inner, '<sub>', '</sub>');
      case 'sup': return applyInlineFormat(inner, '<sup>', '</sup>');
      case 'span': {
        const id = el.id || '';
        if (id === 'steem_cursor_start') return '\x01';
        if (id === 'steem_cursor_end') return '\x02';

        const className = el.className || '';
        if (className.includes('phishy')) {
          const content = inner.replace(/^\n+|\n+$/g, '');
          return `\n\n<div class="phishy">\n\n${content}\n</div>\n\n`;
        } else if (className.includes('text-blue')) {
          const content = inner.replace(/^\n+|\n+$/g, '');
          return `\n\n<div class="text-blue">\n\n${content}\n</div>\n\n`;
        } else if (className.includes('text-green')) {
          const content = inner.replace(/^\n+|\n+$/g, '');
          return `\n\n<div class="text-green">\n\n${content}\n</div>\n\n`;
        }
        return inner;
      }
      case 'center': return `\n<center>\n${inner.trim()}\n</center>\n`;
      case 'blockquote': {
        const processedInner = inner.replace(/^\n+|\n+$/g, '');
        if (!processedInner) return '';
        const lines = processedInner.split('\n');
        const quotedLines = lines.map(line => {
          return line.trim() ? `> ${line}` : '>';
        });
        return `\n${quotedLines.join('\n')}\n`;
      }
      case 'pre': {
        const codeElement = el.querySelector('code');
        const codeContent = codeElement ? codeElement.innerText : el.innerText;
        return `\n\`\`\`\n${codeContent.trim()}\n\`\`\`\n`;
      }
      case 'code': {
        if (el.parentElement?.tagName.toLowerCase() === 'pre') return inner;
        return applyInlineFormat(inner, '`', '`');
      }
      case 'hr': {
        return '\n---\n';
      }
      case 'br': {
        return '\n';
      }
      case 'a': {
        const href = el.getAttribute('href') || '';
        const trimmedInner = inner.trim();
        // If it's a bare auto-link that is an image, we can optionally make it an image embed
        if (isImageAndProxyUrl(href)) {
          if (trimmedInner === href || trimmedInner === '' || trimmedInner === 'image') {
            return `![image](${href})`;
          }
        }
        return `[${inner}](${href})`;
      }
      case 'img': {
        const rawSrc = el.getAttribute('data-canonical-src') || el.getAttribute('src') || '';
        const src = restoreCanonicalUrl(rawSrc);
        const alt = el.getAttribute('alt') || '';
        const className = el.getAttribute('class') || '';
        return className ? `![${alt}](${src} "${className}")` : `![${alt}](${src})`;
      }
      case 'li': {
        // Check for checklist elements
        const checkbox = el.querySelector('input[type="checkbox"]');
        if (checkbox) {
          const isChecked = (checkbox as HTMLInputElement).checked;
          const cleanText = inner.replace(/\[\s?[xX]?\s?\]/g, '').trim();
          return `- [${isChecked ? 'x' : ' '}] ${cleanText}\n`;
        }
        if (inner.trim().startsWith('[ ]')) {
          return `- [ ] ${inner.trim().substring(3).trim()}\n`;
        } else if (inner.trim().startsWith('[x]') || inner.trim().startsWith('[X]')) {
          return `- [x] ${inner.trim().substring(3).trim()}\n`;
        }
        return `- ${inner.trim()}\n`;
      }
      case 'ul': return `\n${inner.trim()}\n`;
      case 'ol': {
        let olText = '';
        let count = 1;
        el.childNodes.forEach(child => {
          if (child.nodeName.toLowerCase() === 'li') {
            const childText = convertNode(child, true, insideTable).replace(/^-\s*/, '').trim();
            olText += `${count}. ${childText}\n`;
            count++;
          }
        });
        return `\n${olText.trim()}\n`;
      }
      case 'table': {
        if (insideTable || el.getAttribute('data-format') === 'html') {
          const clone = el.cloneNode(true) as HTMLElement;
          clone.removeAttribute('data-empty');
          clone.removeAttribute('data-placeholder');
          clone.classList?.remove('table-spacer', 'top-spacer', 'bottom-spacer');
          const compact = clone.outerHTML.replace(/\r?\n+/g, ' ').replace(/\s{2,}/g, ' ').trim();
          return insideTable ? compact : `\n${compact}\n`;
        }

        const getDirectChildren = (parent: Element, tagNames: string[]): HTMLElement[] => {
          return Array.from(parent.children).filter(child => tagNames.includes(child.tagName.toLowerCase())) as HTMLElement[];
        };

        const thead = getDirectChildren(el, ['thead'])[0];
        const tbodies = getDirectChildren(el, ['tbody']);
        
        const headerRow = thead 
          ? getDirectChildren(thead, ['tr'])[0] 
          : getDirectChildren(el, ['tr'])[0];
        
        const convertCell = (cell: HTMLElement) => {
          let cellMd = '';
          cell.childNodes.forEach(child => {
            cellMd += convertNode(child, false, true);
          });
          // Escape unescaped pipe characters so they do not break Markdown table columns
          cellMd = cellMd.replace(/(?<!\\)\|/g, '\\|');
          // Replace newlines with <br> to keep row on a single line
          return cellMd.replace(/\r?\n/g, '<br>').replace(/^(<br>|\s)+/, '').replace(/(<br>|\s)+$/, '') || ' ';
        };

        const headerCells = headerRow ? getDirectChildren(headerRow, ['th', 'td']) : [];
        const headers = headerCells.map(c => convertCell(c));

        const bodyRows: HTMLElement[] = tbodies.length > 0
          ? tbodies.flatMap(tb => getDirectChildren(tb, ['tr']))
          : getDirectChildren(el, ['tr']).filter(r => r !== headerRow);
        
        const rows: string[][] = [];
        for (let r = 0; r < bodyRows.length; r++) {
          const cells = getDirectChildren(bodyRows[r], ['td', 'th']).map(c => convertCell(c));
          if (cells.length > 0) {
            rows.push(cells);
          }
        }

        if (headers.length === 0 && rows.length > 0) {
          const colCount = rows[0].length;
          for (let c = 0; c < colCount; c++) headers.push(`Col ${c + 1}`);
        }

        if (headers.length > 0) {
          let tableMd = '\n| ' + headers.join(' | ') + ' |\n';
          tableMd += '| ' + headers.map(() => '---').join(' | ') + ' |\n';
          rows.forEach(row => {
            const paddedRow = [...row];
            while (paddedRow.length < headers.length) paddedRow.push(' ');
            tableMd += '| ' + paddedRow.slice(0, headers.length).join(' | ') + ' |\n';
          });
          return tableMd;
        }
        return inner;
      }
      case 'tr':
      case 'thead':
      case 'tbody':
      case 'th':
      case 'td': {
        return inner;
      }
      case 'div':
      case 'p': {
        const className = el.className || '';
        if (className.includes('pull-left')) {
          return `\n<div class="pull-left">\n${inner.trim()}\n</div>\n`;
        } else if (className.includes('pull-right')) {
          return `\n<div class="pull-right">\n${inner.trim()}\n</div>\n`;
        } else if (className.includes('clearfix')) {
          return `\n<div class="clearfix"></div>\n`;
        } else if (className.includes('text-justify')) {
          return `\n<div class="text-justify">\n${inner.trim()}\n</div>\n`;
        } else if (className.includes('text-right')) {
          return `\n<div class="text-right">\n${inner.trim()}\n</div>\n`;
        } else if (className.includes('text-center')) {
          return `\n<div class="text-center">\n${inner.trim()}\n</div>\n`;
        } else if (className.includes('phishy')) {
          const content = inner.replace(/^\n+|\n+$/g, '');
          return `\n\n<div class="phishy">\n\n${content}\n</div>\n\n`;
        } else if (className.includes('text-blue')) {
          const content = inner.replace(/^\n+|\n+$/g, '');
          return `\n\n<div class="text-blue">\n\n${content}\n</div>\n\n`;
        } else if (className.includes('text-green')) {
          const content = inner.replace(/^\n+|\n+$/g, '');
          return `\n\n<div class="text-green">\n\n${content}\n</div>\n\n`;
        }

        if (className.includes('table-spacer') || el.hasAttribute('data-placeholder') || el.hasAttribute('data-empty')) {
           const cleanedText = inner.replace(/↵\s*(Початок|Кінець|Новий|Top|End|New|Inicio|Fin|Nuevo|게시물|새)\s*(допису|publicación|post|параграф|рядок|párrafo|paragraph|문단|시작|끝)?.*/gi, '').trim();
           const visibleText = (el.textContent || '').replace(/↵\s*(Початок|Кінець|Новий|Top|End|New|Inicio|Fin|Nuevo|게시물|새)\s*(допису|publicación|post|параграф|рядок|párrafo|paragraph|문단|시작|끝)?.*/gi, '').trim();
           if (cleanedText === '' || visibleText === '') {
             return '';
           }
        }

        // eslint-disable-next-line no-control-regex
        const textWithoutMarkers = inner.replace(/[\x01\x02]/g, '').trim();
        if (textWithoutMarkers === '') {
           if (className.includes('table-spacer') && ((el.textContent || '').trim() === '' || el.getAttribute('data-empty') === 'true')) {
             return '';
           }
           // Return pure newline or marker without inflating surrounding line breaks
           return inner.length > 0 ? inner : '\n';
        }
        // We wrap normal paragraph content with newlines
        return `\n${inner}\n`;
      }
      default: return inner;
    }
  };

  let md = '';
  body.childNodes.forEach(node => {
    md += convertNode(node);
  });

  return md
    .replace(/\u200B/g, '')
    .replace(/\r\n/g, '\n')
    // Allow multiple intentional empty lines (up to 6 newlines) instead of collapsing down to \n\n
    .replace(/\n{7,}/g, '\n\n\n\n\n\n')
    .replace(/(\|[^\n]+\|)(\n{3,})(\|[^\n]+\|)/g, (match, r1, nl, r2) => {
      const count = nl.length - 1;
      return `${r1}${nl.substring(0, count)}${r2}`;
    })
    .replace(/((?:^|\n)[\t ]*(?:[-*+]|\d+\.)[^\n]+)(\n{3,})([\t ]*(?:[-*+]|\d+\.)[^\n]+)/g, (match, r1, nl, r2) => {
      const count = nl.length - 1;
      return `${r1}${nl.substring(0, count)}${r2}`;
    })
    .trim();
}

export function isImageAndProxyUrl(url: string): boolean {
  const cleanUrl = url.trim().toLowerCase();
  // Standard extensions
  if (/\.(png|jpg|jpeg|gif|webp|svg|bmp|tiff|avif|heic|heif)(\?.*)?$/i.test(cleanUrl)) return true;
  // Steemit, Ecency, and Hive image proxy domains
  if (/^https?:\/\/(?:cdn\.)?steemitimages\.com\//i.test(cleanUrl)) return true;
  if (/^https?:\/\/images\.hive\.blog\//i.test(cleanUrl)) return true;
  if (/^https?:\/\/images\.ecency\.com\//i.test(cleanUrl)) return true;
  return false;
}

function trimTrailingUnbalancedAndPunctuation(rawUrl: string): { url: string; trailing: string } {
  let url = rawUrl;
  let trailing = '';

  while (url.length > 0) {
    const lastChar = url[url.length - 1];
    if (/[.,;:!?]/.test(lastChar)) {
      trailing = lastChar + trailing;
      url = url.slice(0, -1);
      continue;
    }
    if (lastChar === ')') {
      const openCount = (url.match(/\(/g) || []).length;
      const closeCount = (url.match(/\)/g) || []).length;
      if (closeCount > openCount) {
        trailing = ')' + trailing;
        url = url.slice(0, -1);
        continue;
      }
    }
    if ((lastChar === "'" || lastChar === '"') && !url.slice(0, -1).includes(lastChar)) {
      trailing = lastChar + trailing;
      url = url.slice(0, -1);
      continue;
    }
    break;
  }

  return { url, trailing };
}

export function convertBareImageUrlsToMarkdown(text: string): string {
  if (!text) return '';

  // Match full HTTP/HTTPS URLs including balanced parens/apostrophes/query params up to whitespace or delimiters
  const urlRegex = /https?:\/\/[^\s<>"`]+/gi;

  return text.replace(urlRegex, (rawMatch, index) => {
    const { url: match, trailing } = trimTrailingUnbalancedAndPunctuation(rawMatch);
    if (!match) return rawMatch;

    // Avoid double matching or matching inside Markdown link syntax [alt](url)
    const before = text.substring(Math.max(0, index - 4), index);
    const afterStart = index + match.length;
    const after = text.substring(afterStart, afterStart + 2);

    // Avoid HTML attribute values like src="..." or data-canonical-src="..."
    const beforeLong = text.substring(Math.max(0, index - 30), index);
    if (
      beforeLong.includes('src="') ||
      beforeLong.includes("src='") ||
      beforeLong.includes('href="') ||
      beforeLong.includes("href='") ||
      beforeLong.includes('url(')
    ) {
      return rawMatch;
    }

    // Already inside Markdown link/image syntax ](url)
    if (before.endsWith('](') || before.endsWith('![') || before.endsWith('[') || after.startsWith(']')) {
      return rawMatch;
    }

    if (isImageAndProxyUrl(match)) {
      return `![image](${match})${trailing}`;
    }

    return rawMatch;
  });
}
