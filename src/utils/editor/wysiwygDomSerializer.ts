import { processContentForSteem } from '../../hooks/useSteemQueue';
import { getMarked } from '../markdownParser';
import { isOffsetInTechnicalZone } from '../formatUtils';

export const VISUAL_CURSOR_MARKER_START = '\uE000';
export const VISUAL_CURSOR_MARKER_END = '\uE001';

export function isWysiwygContentEmpty(el: HTMLElement | null): boolean {
  if (!el) return true;
  if (el.querySelector('img, table, iframe, hr, pre, blockquote, ul, ol, video, audio')) {
    return false;
  }
  const rawText = el.textContent || '';
  const cleanText = rawText.replace(/[\u200B-\u200D\uFEFF\r\n\t\s\u00A0]/g, '');
  return cleanText.length === 0;
}

export async function prepareVisualHtmlFromMarkdown(
  sourceContent: string,
  pos: { start: number; end: number } | null,
  newParagraphPlaceholder: string
): Promise<{ rawHtml: string; textContent: string } | null> {
  let textContent = sourceContent;
  if (!textContent.endsWith('\n')) {
    textContent += '\n';
  }

  const m = getMarked();
  if (!m) return null;

  let textWithMarkers = textContent;

  if (pos) {
    const safeStart = Math.max(0, Math.min(pos.start, textContent.length));
    const safeEnd = Math.max(0, Math.min(pos.end, textContent.length));
    const isStartInTech = isOffsetInTechnicalZone(textContent, safeStart).inTechnicalZone;
    const isEndInTech = isOffsetInTechnicalZone(textContent, safeEnd).inTechnicalZone;

    if (!isStartInTech && !isEndInTech) {
      if (safeStart === safeEnd) {
        textWithMarkers =
          textContent.slice(0, safeStart) + VISUAL_CURSOR_MARKER_START + textContent.slice(safeStart);
      } else {
        const first = Math.min(safeStart, safeEnd);
        const second = Math.max(safeStart, safeEnd);
        textWithMarkers =
          textContent.slice(0, first) +
          VISUAL_CURSOR_MARKER_START +
          textContent.slice(first, second) +
          VISUAL_CURSOR_MARKER_END +
          textContent.slice(second);
      }
    }
  }

  const processed = processContentForSteem(textWithMarkers);
  // Blank-line preservation (\n{3,}) is handled once inside markdownParser.ts (skipping code blocks)
  let rawHtml = await m.parse(processed);

  const tempDiv = document.createElement('div');
  tempDiv.innerHTML = rawHtml;

  tempDiv.querySelectorAll('li > p:only-child').forEach((p) => {
    const parent = p.parentNode;
    if (parent) {
      while (p.firstChild) {
        parent.insertBefore(p.firstChild, p);
      }
      parent.removeChild(p);
    }
  });

  Array.from(tempDiv.childNodes).forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).tagName === 'BR') {
      const p = document.createElement('p');
      p.className = 'editor-blank-line';
      p.innerHTML = '<br>';
      tempDiv.replaceChild(p, node);
    }
  });

  tempDiv.querySelectorAll('ul, ol, table, thead, tbody, tr').forEach((parent) => {
    Array.from(parent.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE && !child.nodeValue?.trim()) {
        parent.removeChild(child);
      }
    });
  });

  const blockTags = ['TABLE'];

  tempDiv.querySelectorAll('.table-spacer, [data-placeholder], [data-empty]').forEach((spacerEl) => {
    const isTop = spacerEl === tempDiv.firstElementChild && spacerEl.classList.contains('top-spacer');
    const isBottom = spacerEl === tempDiv.lastElementChild && spacerEl.classList.contains('bottom-spacer');
    const text = spacerEl.textContent || '';
    const hasContent =
      text.trim() !== '' ||
      spacerEl.children.length > 1 ||
      (spacerEl.children.length === 1 && spacerEl.firstElementChild?.tagName !== 'BR');
    if (!isTop && !isBottom) {
      spacerEl.removeAttribute('data-empty');
      spacerEl.removeAttribute('data-placeholder');
      spacerEl.classList.remove('table-spacer', 'top-spacer', 'bottom-spacer');
    } else if (hasContent) {
      spacerEl.removeAttribute('data-empty');
      spacerEl.removeAttribute('data-placeholder');
      spacerEl.classList.remove('table-spacer', 'top-spacer', 'bottom-spacer');
    }
  });

  const firstEl = tempDiv.firstElementChild;
  if (firstEl && blockTags.includes(firstEl.tagName) && !firstEl.classList.contains('top-spacer')) {
    if (!tempDiv.querySelector('.top-spacer')) {
      const pBefore = document.createElement('p');
      pBefore.className = 'table-spacer top-spacer';
      pBefore.setAttribute('data-empty', 'true');
      pBefore.setAttribute('data-placeholder', newParagraphPlaceholder);
      pBefore.innerHTML = '<br>';
      tempDiv.insertBefore(pBefore, firstEl);
    }
  }

  const lastEl = tempDiv.lastElementChild;
  if (lastEl && blockTags.includes(lastEl.tagName) && !lastEl.classList.contains('bottom-spacer')) {
    if (!tempDiv.querySelector('.bottom-spacer')) {
      const pAfter = document.createElement('p');
      pAfter.className = 'table-spacer bottom-spacer';
      pAfter.setAttribute('data-empty', 'true');
      pAfter.setAttribute('data-placeholder', newParagraphPlaceholder);
      pAfter.innerHTML = '<br>';
      tempDiv.appendChild(pAfter);
    }
  }

  rawHtml = tempDiv.innerHTML;

  if (rawHtml.trim() === '') {
    rawHtml = '<p><br></p>';
  }

  return { rawHtml, textContent };
}

export function cleanClonedWysiwygDom(clonedWysiwyg: HTMLElement): void {
  clonedWysiwyg
    .querySelectorAll('.table-controls, .col-resizer, .row-resizer, [data-ignore-sync]')
    .forEach((el) => el.remove());

  clonedWysiwyg.querySelectorAll('.table-spacer, [data-placeholder], [data-empty]').forEach((spacer) => {
    const isEffectivelyEmpty =
      (spacer.textContent || '').replace(/[\u200B-\u200D\uFEFF\r\n\t\s\u00A0]/g, '') === '' &&
      (!spacer.children.length || (spacer.children.length === 1 && spacer.firstElementChild?.tagName === 'BR'));
    if (isEffectivelyEmpty) {
      // Drop empty table cursor anchors from the CLONE only so live DOM keeps them and Markdown has no phantom blanks
      spacer.remove();
    } else {
      spacer.classList.remove('table-spacer', 'top-spacer', 'bottom-spacer');
      spacer.removeAttribute('data-placeholder');
      spacer.removeAttribute('data-empty');
    }
  });
}
