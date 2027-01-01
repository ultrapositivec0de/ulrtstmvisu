import { useEditorStore } from '../../store';

export interface MarkdownCursorAnchor {
  mode: 'markdown';
  start: number;
  end: number;
  beforeSnippet: string;
  afterSnippet: string;
}

export interface VisualCursorAnchor {
  mode: 'visual';
  range: Range | null;
}

export type CapturedEditorCursorAnchor = MarkdownCursorAnchor | VisualCursorAnchor;

export function escapeHtmlAttr(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function sanitizeAltLabel(name: string): string {
  return (name || 'image').replace(/[[\]\r\n<>]/g, '').trim() || 'image';
}

export function createMarkdownCursorAnchor(
  editorEl: HTMLTextAreaElement | null,
  fallbackCursor?: { start: number; end: number } | null
): MarkdownCursorAnchor {
  const value = editorEl?.value ?? useEditorStore.getState().content ?? '';
  const rawStart =
    editorEl && typeof editorEl.selectionStart === 'number'
      ? editorEl.selectionStart
      : fallbackCursor?.start ?? value.length;
  const rawEnd =
    editorEl && typeof editorEl.selectionEnd === 'number'
      ? editorEl.selectionEnd
      : fallbackCursor?.end ?? rawStart;
  const start = Math.max(0, Math.min(value.length, rawStart));
  const end = Math.max(start, Math.min(value.length, rawEnd));

  return {
    mode: 'markdown',
    start,
    end,
    beforeSnippet: value.slice(Math.max(0, start - 24), start),
    afterSnippet: value.slice(end, Math.min(value.length, end + 24)),
  };
}

export function resolveMarkdownAnchorRange(
  baseText: string,
  anchor: MarkdownCursorAnchor
): { start: number; end: number } {
  const clampedStart = Math.max(0, Math.min(baseText.length, anchor.start));
  const clampedEnd = Math.max(clampedStart, Math.min(baseText.length, anchor.end));
  const { beforeSnippet, afterSnippet } = anchor;

  const matchesBefore =
    !beforeSnippet || baseText.slice(clampedStart - beforeSnippet.length, clampedStart) === beforeSnippet;
  const matchesAfter =
    !afterSnippet || baseText.slice(clampedEnd, clampedEnd + afterSnippet.length) === afterSnippet;

  if (matchesBefore && matchesAfter) {
    return { start: clampedStart, end: clampedEnd };
  }

  // If surrounding text shifted before placeholder insertion, search nearest combined context
  if (anchor.start === anchor.end && (beforeSnippet || afterSnippet)) {
    const combined = beforeSnippet + afterSnippet;
    if (combined.length >= 4) {
      let bestIdx = -1;
      let bestDist = Infinity;
      let searchFrom = 0;
      while (searchFrom <= baseText.length) {
        const idx = baseText.indexOf(combined, searchFrom);
        if (idx === -1) break;
        const candidatePos = idx + beforeSnippet.length;
        const dist = Math.abs(candidatePos - clampedStart);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = candidatePos;
        }
        searchFrom = idx + 1;
      }
      if (bestIdx !== -1) {
        return { start: bestIdx, end: bestIdx };
      }
    }

    if (beforeSnippet.length >= 4) {
      let bestIdx = -1;
      let bestDist = Infinity;
      let searchFrom = 0;
      while (searchFrom <= baseText.length) {
        const idx = baseText.indexOf(beforeSnippet, searchFrom);
        if (idx === -1) break;
        const candidatePos = idx + beforeSnippet.length;
        const dist = Math.abs(candidatePos - clampedStart);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = candidatePos;
        }
        searchFrom = idx + 1;
      }
      if (bestIdx !== -1) {
        return { start: bestIdx, end: bestIdx };
      }
    }
  }

  return { start: clampedStart, end: clampedEnd };
}

export function insertMarkdownPlaceholdersAtRange(
  editorEl: HTMLTextAreaElement | null,
  range: { start: number; end: number },
  files: File[],
  tokens: string[],
  options: { moveCaretAfter?: boolean } = {}
): boolean {
  const baseText = editorEl?.value ?? useEditorStore.getState().content ?? '';
  const start = Math.max(0, Math.min(baseText.length, range.start));
  const end = Math.max(start, Math.min(baseText.length, range.end));

  const placeholders = files
    .map((file, idx) => `![Uploading ${sanitizeAltLabel(file.name)}...](#steem-upload-${tokens[idx]})`)
    .join('\n');

  const before = baseText.slice(0, start);
  const after = baseText.slice(end);
  const padBefore = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
  const padAfter = after.length > 0 && !after.startsWith('\n') ? '\n' : '';
  const insertedBlock = `${padBefore}${placeholders}${padAfter}`;
  const nextContent = before + insertedBlock + after;

  if (editorEl) {
    const prevSelStart = editorEl.selectionStart;
    const prevSelEnd = editorEl.selectionEnd;
    const scrollTop = editorEl.scrollTop;
    const scrollLeft = editorEl.scrollLeft;

    editorEl.value = nextContent;

    const delta = insertedBlock.length - (end - start);
    const caretAfterInserted = start + insertedBlock.length;
    const stayedAtAnchor = prevSelStart === start && prevSelEnd === end;

    let nextStart: number;
    let nextEnd: number;

    if (options.moveCaretAfter || stayedAtAnchor || typeof prevSelStart !== 'number') {
      nextStart = caretAfterInserted;
      nextEnd = caretAfterInserted;
    } else {
      const mapOffset = (offset: number): number => {
        if (offset <= start) return offset;
        if (offset >= end) return offset + delta;
        return caretAfterInserted;
      };
      nextStart = Math.max(0, Math.min(nextContent.length, mapOffset(prevSelStart)));
      nextEnd =
        typeof prevSelEnd === 'number'
          ? Math.max(nextStart, Math.min(nextContent.length, mapOffset(prevSelEnd)))
          : nextStart;
    }

    try {
      editorEl.setSelectionRange(nextStart, nextEnd);
    } catch {
      // ignore selection restoration errors
    }
    editorEl.scrollTop = scrollTop;
    editorEl.scrollLeft = scrollLeft;
  }

  useEditorStore.getState().setContent(nextContent);
  return true;
}

/**
 * Replaces an upload placeholder token in Markdown while preserving the user's
 * live selection and scroll position even when typing before or after the placeholder.
 */
export function replaceMarkdownUploadToken(
  editorEl: HTMLTextAreaElement | null,
  token: string,
  replacement: string
): boolean {
  const currentText = editorEl?.value ?? useEditorStore.getState().content ?? '';
  const escapedToken = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const mdPattern = new RegExp(`!?\\[[^\\]]*\\]\\(#steem-upload-${escapedToken}\\)`, 'g');

  const matches: Array<{ start: number; end: number }> = [];
  let match: RegExpExecArray | null;
  while ((match = mdPattern.exec(currentText)) !== null) {
    matches.push({ start: match.index, end: match.index + match[0].length });
  }
  if (matches.length === 0) return false;

  const mapOffset = (offset: number): number => {
    let shift = 0;
    for (const m of matches) {
      if (offset <= m.start) {
        return offset + shift;
      }
      if (offset < m.end) {
        return m.start + shift + replacement.length;
      }
      shift += replacement.length - (m.end - m.start);
    }
    return offset + shift;
  };

  let nextText = '';
  let lastIndex = 0;
  for (const m of matches) {
    nextText += currentText.slice(lastIndex, m.start) + replacement;
    lastIndex = m.end;
  }
  nextText += currentText.slice(lastIndex);

  if (editorEl) {
    const prevStart = editorEl.selectionStart ?? nextText.length;
    const prevEnd = editorEl.selectionEnd ?? prevStart;
    const scrollTop = editorEl.scrollTop;
    const scrollLeft = editorEl.scrollLeft;

    editorEl.value = nextText;
    const nextStart = Math.max(0, Math.min(nextText.length, mapOffset(prevStart)));
    const nextEnd = Math.max(nextStart, Math.min(nextText.length, mapOffset(prevEnd)));
    try {
      editorEl.setSelectionRange(nextStart, nextEnd);
    } catch {
      // ignore selection restoration errors
    }
    editorEl.scrollTop = scrollTop;
    editorEl.scrollLeft = scrollLeft;
  }

  useEditorStore.getState().setContent(nextText);
  return true;
}

export function captureVisualCursorRange(
  wysiwygEl: HTMLDivElement | null,
  savedRangeRef?: React.MutableRefObject<Range | null>
): Range | null {
  if (!wysiwygEl) return null;
  if (typeof window !== 'undefined') {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const liveRange = sel.getRangeAt(0);
      if (wysiwygEl.contains(liveRange.commonAncestorContainer)) {
        return liveRange.cloneRange();
      }
    }
  }
  if (savedRangeRef?.current && wysiwygEl.contains(savedRangeRef.current.commonAncestorContainer)) {
    return savedRangeRef.current.cloneRange();
  }
  return null;
}

function isInsideInlineTextContainer(node: Node, root: HTMLElement): boolean {
  let curr: Node | null = node.nodeType === Node.TEXT_NODE ? node.parentNode : node;
  while (curr && curr !== root) {
    if (curr.nodeType === Node.ELEMENT_NODE) {
      const tag = (curr as HTMLElement).tagName.toLowerCase();
      if (['p', 'li', 'blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'td', 'th'].includes(tag)) {
        return Boolean((curr.textContent || '').trim().length > 0);
      }
    }
    curr = curr.parentNode;
  }
  return false;
}

export function insertVisualUploadPlaceholders(
  wysiwygEl: HTMLDivElement,
  range: Range | null,
  files: File[],
  tokens: string[],
  options: { moveCaretAfter?: boolean } = {}
): void {
  const canUseRange = Boolean(range && wysiwygEl.contains(range.commonAncestorContainer));
  const useInline =
    files.length === 1 &&
    canUseRange &&
    range &&
    isInsideInlineTextContainer(range.startContainer, wysiwygEl);

  const frag = document.createDocumentFragment();
  let lastInserted: Node | null = null;

  for (let idx = 0; idx < files.length; idx++) {
    const file = files[idx];
    const a = document.createElement('a');
    a.setAttribute('href', `#steem-upload-${tokens[idx]}`);
    a.setAttribute('data-steem-upload-token', tokens[idx]);
    a.textContent = `⏳ ${sanitizeAltLabel(file.name)}...`;

    if (useInline) {
      const spacer = document.createTextNode('\u200B');
      frag.appendChild(a);
      lastInserted = frag.appendChild(spacer);
    } else {
      const p = document.createElement('p');
      p.appendChild(a);
      lastInserted = frag.appendChild(p);
    }
  }

  if (canUseRange && range) {
    range.deleteContents();
    range.insertNode(frag);
  } else {
    wysiwygEl.appendChild(frag);
  }

  if (options.moveCaretAfter && lastInserted && typeof window !== 'undefined') {
    const sel = window.getSelection();
    if (sel) {
      try {
        const afterRange = document.createRange();
        if (lastInserted.nodeType === Node.TEXT_NODE) {
          afterRange.setStart(lastInserted, (lastInserted.textContent || '').length);
        } else {
          afterRange.setStartAfter(lastInserted);
        }
        afterRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(afterRange);
      } catch {
        // ignore caret placement errors
      }
    }
  }
}

export function replaceVisualUploadToken(
  wysiwygEl: HTMLDivElement | null,
  token: string,
  payload: { url: string; altLabel: string } | null
): boolean {
  if (!wysiwygEl) return false;
  const anchor = wysiwygEl.querySelector(`a[href="#steem-upload-${token}"]`);
  if (!anchor) return false;

  if (!payload) {
    const parentP = anchor.parentElement;
    anchor.remove();
    if (parentP && parentP.tagName === 'P' && !parentP.textContent?.trim() && parentP.children.length === 0) {
      parentP.remove();
    }
    return true;
  }

  const img = document.createElement('img');
  img.setAttribute('src', payload.url);
  img.setAttribute('alt', escapeHtmlAttr(payload.altLabel));
  anchor.replaceWith(img);
  return true;
}

export interface AnchoredFirstImageUploadConfig {
  cursorAnchor: CapturedEditorCursorAnchor | null;
  editorRef?: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef?: React.RefObject<HTMLDivElement | null>;
  updateContentFromWysiwyg?: (forceImmediate?: boolean) => void;
  recordBeforeMutation?: (immediate?: boolean) => void;
  formatPlainImageMarkup?: (url: string, name: string, exifTable?: string) => string;
}

export function buildAnchoredFirstImageUploadOptions({
  cursorAnchor,
  editorRef,
  wysiwygRef,
  updateContentFromWysiwyg,
  recordBeforeMutation,
  formatPlainImageMarkup,
}: AnchoredFirstImageUploadConfig) {
  let firstToken: string | null = null;

  return {
    insertFirstAtCursor: false as const,
    onBatchReady: (resolvedFiles: File[]) => {
      if (resolvedFiles.length === 0 || !cursorAnchor) return;
      const firstFile = resolvedFiles[0];
      firstToken = `w_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}_0`;
      recordBeforeMutation?.(true);

      if (cursorAnchor.mode === 'markdown') {
        const editorEl = editorRef?.current ?? null;
        const baseText = editorEl?.value ?? useEditorStore.getState().content ?? '';
        const targetRange = resolveMarkdownAnchorRange(baseText, cursorAnchor);
        insertMarkdownPlaceholdersAtRange(editorEl, targetRange, [firstFile], [firstToken]);
      } else if (cursorAnchor.mode === 'visual' && wysiwygRef?.current) {
        insertVisualUploadPlaceholders(
          wysiwygRef.current,
          cursorAnchor.range,
          [firstFile],
          [firstToken],
          { moveCaretAfter: true }
        );
        updateContentFromWysiwyg?.(true);
      }
    },
    onFileUploaded: (file: File, finalUrl: string, exifTable: string, index: number) => {
      if (index !== 0 || !firstToken) return;
      const altLabel = sanitizeAltLabel(file.name);

      if (replaceVisualUploadToken(wysiwygRef?.current ?? null, firstToken, { url: finalUrl, altLabel })) {
        updateContentFromWysiwyg?.(true);
        return;
      }

      const formatted = formatPlainImageMarkup
        ? formatPlainImageMarkup(finalUrl, file.name || altLabel, exifTable)
        : `![${altLabel}](${finalUrl})${exifTable ? `\n${exifTable}` : ''}`;

      replaceMarkdownUploadToken(editorRef?.current ?? null, firstToken, formatted);
    },
    onFileFailed: (_file: File, _err: Error, index: number) => {
      if (index !== 0 || !firstToken) return;

      if (replaceVisualUploadToken(wysiwygRef?.current ?? null, firstToken, null)) {
        updateContentFromWysiwyg?.(true);
        return;
      }

      replaceMarkdownUploadToken(editorRef?.current ?? null, firstToken, '');
    },
  };
}

