import { expandWordBounds } from '../formatUtils';

/**
 * Formats selected text as a proper CommonMark/Steem blockquote where EVERY line
 * (including empty lines separating paragraphs) is prefixed with `> `.
 * This prevents multi-paragraph quotes from breaking out of the blockquote.
 */
export function formatMarkdownBlockquote(text: string): string {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return '';
  return normalized
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n');
}

/**
 * Appends a formatted blockquote to an existing draft without discarding prior text.
 * Avoids appending an exact duplicate if the exact same formatted quote is already at the end.
 */
export function appendQuoteToDraft(currentDraft: string, quoteText: string): string {
  const formatted = formatMarkdownBlockquote(quoteText);
  if (!formatted) return currentDraft;

  const trimmedEnd = currentDraft.trimEnd();
  if (!trimmedEnd) {
    return `${formatted}\n\n`;
  }

  if (trimmedEnd === formatted || trimmedEnd.endsWith(`\n\n${formatted}`) || trimmedEnd.endsWith(`\n${formatted}`)) {
    return `${trimmedEnd}\n\n`;
  }

  let separator = '\n\n';
  if (currentDraft.endsWith('\n\n')) separator = '';
  else if (currentDraft.endsWith('\n')) separator = '\n';

  return `${currentDraft}${separator}${formatted}\n\n`;
}

/**
 * Safely merges a saved localStorage draft with an auto-inserted quote so
 * neither the user's unsent draft nor the newly selected quote is lost.
 */
export function mergeDraftWithAutoQuote(savedDraft: string, currentValue: string, autoQuote?: string): string {
  const savedTrimmed = savedDraft.trim();
  if (!savedTrimmed) return currentValue;
  if (!currentValue.trim()) return savedDraft;

  const formattedAuto = autoQuote ? formatMarkdownBlockquote(autoQuote) : '';
  if (formattedAuto) {
    if (savedDraft.includes(formattedAuto)) {
      return savedDraft;
    }
    return `${savedDraft.trimEnd()}\n\n${formattedAuto}\n\n`;
  }

  if (savedDraft.includes(currentValue.trim())) {
    return savedDraft;
  }
  return `${savedDraft.trimEnd()}\n\n${currentValue.trimStart()}`;
}

/**
 * Removes an auto-inserted quote block from a composer body in one click,
 * preserving any text the user has already typed around it.
 */
export function stripQuoteFromDraft(body: string, quoteText: string): string {
  const formatted = formatMarkdownBlockquote(quoteText);
  if (!formatted || !body) return body;

  const idx = body.indexOf(formatted);
  if (idx === -1) return body;

  const before = body.slice(0, idx).replace(/\n{2,}$/, '\n');
  const after = body.slice(idx + formatted.length).replace(/^\n{1,2}/, '');
  const combined = `${before}${before && after ? '\n' : ''}${after}`.trimStart();
  return combined.trim() ? combined : '';
}

/**
 * Computes word bounds inside a textarea using the shared Ukrainian-aware word matcher.
 */
export function expandTextareaWordBounds(text: string, caretPos: number): { start: number; end: number } {
  return expandWordBounds(text, caretPos);
}

/**
 * Computes the bounds of the current line (excluding trailing newline) at a given caret offset.
 */
export function getTextareaLineBounds(text: string, startPos: number, endPos: number): { start: number; end: number } {
  const lineStart = startPos === 0 ? 0 : text.lastIndexOf('\n', startPos - 1) + 1;
  const nextNl = text.indexOf('\n', endPos);
  const lineEnd = nextNl === -1 ? text.length : nextNl;
  return { start: lineStart, end: lineEnd };
}

/**
 * Extends a textarea selection by one word backward or forward.
 */
export function extendTextareaSelectionByWord(
  text: string,
  start: number,
  end: number,
  direction: 'backward' | 'forward',
): { start: number; end: number } {
  const isWord = /[\p{L}\p{N}'’\u02BC_-]/u;
  if (direction === 'backward') {
    let pos = start;
    while (pos > 0 && !isWord.test(text[pos - 1])) pos--;
    while (pos > 0 && isWord.test(text[pos - 1])) pos--;
    return { start: pos, end };
  }
  let pos = end;
  while (pos < text.length && !isWord.test(text[pos])) pos++;
  while (pos < text.length && isWord.test(text[pos])) pos++;
  return { start, end: pos };
}

/**
 * Extends or shrinks the active DOM Selection by word or sentence.
 * Uses Selection.modify when available (Chrome/Safari/Firefox), with a Range fallback
 * for browsers/environments without Selection.modify support.
 */
export function modifyDomSelection(
  direction: 'backward' | 'forward',
  unit: 'word' | 'sentence' | 'paragraph',
): string {
  if (typeof window === 'undefined') return '';
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return '';

  const range = sel.getRangeAt(0);
  if (unit === 'paragraph') {
    const startEl =
      range.startContainer.nodeType === Node.TEXT_NODE
        ? range.startContainer.parentElement
        : (range.startContainer as HTMLElement);
    const block = startEl?.closest?.('p, li, blockquote, h1, h2, h3, h4, h5, h6, pre') as HTMLElement | null;
    if (block) {
      const nextRange = document.createRange();
      nextRange.selectNodeContents(block);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      return sel.toString().trim();
    }
  }

  const modifiable = sel as Selection & {
    modify?: (alter: string, direction: string, granularity: string) => void;
  };

  if (typeof modifiable.modify === 'function') {
    try {
      modifiable.modify('extend', direction, unit === 'paragraph' ? 'paragraph' : unit);
      return sel.toString().trim();
    } catch {
      // Fall through to Range fallback
    }
  }

  // Fallback for environments without Selection.modify: extend within current text node
  if (direction === 'backward' && range.startContainer.nodeType === Node.TEXT_NODE) {
    const txt = range.startContainer.nodeValue || '';
    const nextBounds = extendTextareaSelectionByWord(txt, range.startOffset, range.startOffset, 'backward');
    const nextRange = range.cloneRange();
    nextRange.setStart(range.startContainer, nextBounds.start);
    sel.removeAllRanges();
    sel.addRange(nextRange);
  } else if (direction === 'forward' && range.endContainer.nodeType === Node.TEXT_NODE) {
    const txt = range.endContainer.nodeValue || '';
    const nextBounds = extendTextareaSelectionByWord(txt, range.endOffset, range.endOffset, 'forward');
    const nextRange = range.cloneRange();
    nextRange.setEnd(range.endContainer, nextBounds.end);
    sel.removeAllRanges();
    sel.addRange(nextRange);
  }

  return sel.toString().trim();
}

/**
 * Selects the full contents of a block element and returns its trimmed text.
 */
export function selectElementText(el: HTMLElement): string {
  const text = (el.innerText || el.textContent || '').trim();
  if (!text) return '';
  if (typeof window !== 'undefined') {
    const sel = window.getSelection();
    if (sel) {
      try {
        const range = document.createRange();
        range.selectNodeContents(el);
        sel.removeAllRanges();
        sel.addRange(range);
      } catch {
        // Ignore selection errors in constrained environments
      }
    }
  }
  return text;
}
