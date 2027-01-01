export const STORAGE_KEY_AUTOSAVE_TEMP = 'steem_autosave_temp';
export const STORAGE_KEY_EDITOR_CURSOR = 'steem_editor_cursor';
export const STORAGE_KEY_EDITOR_SCROLL = 'steem_editor_scroll';
export const STORAGE_KEY_VISUAL_HTML_BACKUP = 'steem_autosave_temp_visual_html';
export const STORAGE_KEY_VISUAL_HTML_STALE = 'steem_visual_html_is_stale';

export interface StoredCursorRange {
  start: number;
  end: number;
}

export function readEditorCursor(): StoredCursorRange | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EDITOR_CURSOR);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.start === 'number' && typeof parsed.end === 'number') {
      return { start: parsed.start, end: parsed.end };
    }
  } catch {
    // ignore malformed stored cursor
  }
  return null;
}

export function saveEditorCursor(start: number, end: number): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_EDITOR_CURSOR, JSON.stringify({ start, end }));
  } catch (e) {
    console.debug('Failed to persist editor cursor:', e);
  }
}

export function readEditorScroll(): number | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_EDITOR_SCROLL);
    if (raw === null || raw === '') return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveEditorScroll(scrollTop: number): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_EDITOR_SCROLL, String(scrollTop));
  } catch {
    // ignore storage errors
  }
}

export function clearEditorScroll(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY_EDITOR_SCROLL);
  } catch {
    // ignore storage errors
  }
}

export function readAutosaveMarkdown(): string {
  try {
    const fromLocal = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY_AUTOSAVE_TEMP) : null;
    if (fromLocal) return fromLocal;
    const fromSession = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(STORAGE_KEY_AUTOSAVE_TEMP) : null;
    return fromSession || '';
  } catch {
    return '';
  }
}

export function saveAutosaveMarkdown(content: string): void {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY_AUTOSAVE_TEMP, content);
    } catch {
      // Fallback to sessionStorage if localStorage quota exceeded
    }
  }
  if (typeof sessionStorage !== 'undefined') {
    try {
      sessionStorage.setItem(STORAGE_KEY_AUTOSAVE_TEMP, content);
    } catch {
      // ignore sessionStorage quota errors
    }
  }
}

export function saveVisualHtmlBackup(html: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_VISUAL_HTML_BACKUP, html);
  } catch (e) {
    console.debug(e);
  }
}

export function clearVisualHtmlBackup(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY_VISUAL_HTML_BACKUP);
  } catch {
    // ignore
  }
}

export function setVisualHtmlStale(isStale: boolean): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_VISUAL_HTML_STALE, isStale ? 'true' : 'false');
  } catch {
    // ignore
  }
}
