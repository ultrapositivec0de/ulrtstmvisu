import { useEffect } from 'react';
import { useEditorStore } from '../store';
import { htmlToMarkdown } from '../lib/editorSync';
import { Idiomorph } from 'idiomorph';
import { sanitizeHtmlSafe } from '../utils/markdownParser';
import { processContentForSteem } from './useSteemQueue';
import { usePerformanceStore } from '../store/performanceStore';

export interface UseEditorShortcutsAndAutosaveProps {
  editorMode: 'visual' | 'markdown' | 'reading';
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  previewPaneRef: React.RefObject<HTMLDivElement | null>;
  savedVisualRangeRef: React.MutableRefObject<Range | null>;
  cursorPositionRef: React.MutableRefObject<{ start: number; end: number } | null>;
  hasLoadedRef: React.MutableRefObject<boolean>;
  isFirstRender: React.MutableRefObject<boolean>;
  activeTableRef: React.MutableRefObject<HTMLTableElement | null>;
  activeTableRowRef: React.MutableRefObject<HTMLTableRowElement | null>;
  activeTableCellRef: React.MutableRefObject<HTMLTableCellElement | null>;
  setActiveTable: (t: HTMLTableElement | null) => void;
  setActiveTableRow: (r: HTMLTableRowElement | null) => void;
  setActiveTableCell: (c: HTMLTableCellElement | null) => void;
  saveVisualSelection: () => void;
  saveCursorPosition: () => void;
  syncCursorVisualToMarkdown?: () => { md: string } | null;
  saveLargeStorage: (key: string, val: string) => void;
  STORAGE_KEY_AUTOSAVE: string;
  isLivePreviewEnabled: boolean;
  onDemandSyncEnabled?: boolean;
  syncScrollEnabled: boolean;
  lang: string;
  getMarked: () => any;
  t: (key: any) => string;
}

export function useEditorShortcutsAndAutosave({
  editorMode,
  editorRef,
  wysiwygRef,
  previewPaneRef,
  savedVisualRangeRef,
  cursorPositionRef,
  hasLoadedRef,
  isFirstRender,
  activeTableRef,
  activeTableRowRef,
  activeTableCellRef,
  setActiveTable,
  setActiveTableRow,
  setActiveTableCell,
  saveVisualSelection,
  saveCursorPosition,
  syncCursorVisualToMarkdown,
  saveLargeStorage,
  STORAGE_KEY_AUTOSAVE,
  isLivePreviewEnabled,
  onDemandSyncEnabled = false,
  syncScrollEnabled,
  lang,
  getMarked,
  t,
}: UseEditorShortcutsAndAutosaveProps) {
  // 1. Selection change listener
  useEffect(() => {
    let visualSelTimer: ReturnType<typeof setTimeout> | null = null;
    const runVisualSelectionCheck = () => {
      saveVisualSelection();
      if (wysiwygRef.current) {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0) {
          try {
            const range = sel.getRangeAt(0);
            if (wysiwygRef.current.contains(range.commonAncestorContainer)) {
              savedVisualRangeRef.current = range.cloneRange();
              
              let node: Node | null = range.commonAncestorContainer;
              if (node.nodeType === 3) node = node.parentNode;
              const table = ((node as Element)?.closest?.('table') as HTMLTableElement) || null;
              const row = ((node as Element)?.closest?.('tr') as HTMLTableRowElement) || null;
              const cell = ((node as Element)?.closest?.('td, th') as HTMLTableCellElement) || null;

              if (activeTableRef.current !== table) {
                activeTableRef.current = table;
                setActiveTable(table);
              }
              if (activeTableRowRef.current !== row) {
                activeTableRowRef.current = row;
                setActiveTableRow(row);
              }
              if (activeTableCellRef.current !== cell) {
                activeTableCellRef.current = cell;
                setActiveTableCell(cell);
              }
            } else {
              if (activeTableRef.current !== null) { activeTableRef.current = null; setActiveTable(null); }
              if (activeTableRowRef.current !== null) { activeTableRowRef.current = null; setActiveTableRow(null); }
              if (activeTableCellRef.current !== null) { activeTableCellRef.current = null; setActiveTableCell(null); }
            }
          } catch {
            if (activeTableRef.current !== null) { activeTableRef.current = null; setActiveTable(null); }
            if (activeTableRowRef.current !== null) { activeTableRowRef.current = null; setActiveTableRow(null); }
            if (activeTableCellRef.current !== null) { activeTableCellRef.current = null; setActiveTableCell(null); }
          }
        } else {
          if (activeTableRef.current !== null) { activeTableRef.current = null; setActiveTable(null); }
          if (activeTableRowRef.current !== null) { activeTableRowRef.current = null; setActiveTableRow(null); }
          if (activeTableCellRef.current !== null) { activeTableCellRef.current = null; setActiveTableCell(null); }
        }
      }
    };

    let visualCursorPersistTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleVisualCursorPersist = () => {
      if (!syncCursorVisualToMarkdown || !wysiwygRef.current) return;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || !wysiwygRef.current.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        return;
      }
      if (visualCursorPersistTimer) clearTimeout(visualCursorPersistTimer);
      visualCursorPersistTimer = setTimeout(() => {
        visualCursorPersistTimer = null;
        if (editorMode === 'visual' && wysiwygRef.current) {
          syncCursorVisualToMarkdown();
        }
      }, 450);
    };

    const handleSelectionChange = () => {
      if (editorMode === 'visual') {
        if (onDemandSyncEnabled) {
          if (visualSelTimer) clearTimeout(visualSelTimer);
          visualSelTimer = setTimeout(() => {
            visualSelTimer = null;
            runVisualSelectionCheck();
            scheduleVisualCursorPersist();
          }, 220);
        } else {
          runVisualSelectionCheck();
          scheduleVisualCursorPersist();
        }
      } else if (editorMode === 'markdown') {
        saveCursorPosition();
        if (activeTableRef.current !== null) { activeTableRef.current = null; setActiveTable(null); }
        if (activeTableRowRef.current !== null) { activeTableRowRef.current = null; setActiveTableRow(null); }
        if (activeTableCellRef.current !== null) { activeTableCellRef.current = null; setActiveTableCell(null); }
      }
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      if (visualSelTimer) clearTimeout(visualSelTimer);
      if (visualCursorPersistTimer) clearTimeout(visualCursorPersistTimer);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, [editorMode, onDemandSyncEnabled, saveVisualSelection, saveCursorPosition, syncCursorVisualToMarkdown, activeTableRef, activeTableRowRef, activeTableCellRef, setActiveTable, setActiveTableRow, setActiveTableCell, savedVisualRangeRef, wysiwygRef]);

  // 2. Debounced persistence for auto-save
  useEffect(() => {
    let timer: any;
    const unsubscribe = useEditorStore.subscribe((state, prevState) => {
      if (state.content !== prevState.content) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          if (hasLoadedRef.current) {
            saveLargeStorage(STORAGE_KEY_AUTOSAVE, state.content);
            if (cursorPositionRef.current) {
              try {
                localStorage.setItem('steem_editor_cursor', JSON.stringify(cursorPositionRef.current));
              } catch (err) {
                console.debug(err);
              }
            }
          }
        }, 350);
      }
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [saveLargeStorage, cursorPositionRef, hasLoadedRef, STORAGE_KEY_AUTOSAVE]);

  // 3. Synchronous flush on page reload / unload / visibility hidden
  useEffect(() => {
    const flushSave = () => {
      if (!hasLoadedRef.current) return;

      try {
        if (editorMode === 'markdown' && editorRef.current) {
          const ta = editorRef.current;
          const val = ta.value;
          if (val !== undefined && val !== null) {
            useEditorStore.setState({ content: val });
            saveLargeStorage(STORAGE_KEY_AUTOSAVE, val);
          }
          const pos = { start: ta.selectionStart ?? 0, end: ta.selectionEnd ?? 0 };
          cursorPositionRef.current = pos;
          try {
            localStorage.setItem('steem_editor_cursor', JSON.stringify(pos));
            localStorage.setItem('steem_editor_scroll', String(ta.scrollTop || 0));
          } catch {
            // ignore storage errors
          }
        } else if (editorMode === 'visual' && wysiwygRef.current) {
          try {
            localStorage.setItem('steem_editor_scroll', String(wysiwygRef.current.scrollTop || 0));
          } catch {
            // ignore storage errors
          }
          const synced = syncCursorVisualToMarkdown?.();
          const md = synced?.md ?? htmlToMarkdown(wysiwygRef.current.innerHTML);
          if (md !== undefined && md !== null) {
            useEditorStore.setState({ content: md });
            saveLargeStorage(STORAGE_KEY_AUTOSAVE, md);
          }
        }
      } catch (err) {
        console.debug('Autosave flush on unload failed:', err);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushSave();
      }
    };

    window.addEventListener('beforeunload', flushSave);
    window.addEventListener('pagehide', flushSave);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', flushSave);
      window.removeEventListener('pagehide', flushSave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [editorMode, saveLargeStorage, editorRef, wysiwygRef, hasLoadedRef, cursorPositionRef, syncCursorVisualToMarkdown, STORAGE_KEY_AUTOSAVE]);

  // 4. Update live preview pane HTML morphing
  useEffect(() => {
    const preview = previewPaneRef.current;
    if (!isLivePreviewEnabled) {
      if (preview && !preview.querySelector('svg.opacity-40')) {
        preview.innerHTML = `<div class="flex flex-col items-center justify-center h-full text-[var(--text-muted)] text-sm gap-2 py-12 text-center select-none">
          <svg class="w-8 h-8 opacity-40" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
          </svg>
          <p>${t('livePreviewDisabledHint')}</p>
        </div>`;
      }
      return;
    }

    const updatePreview = async () => {
      const m = getMarked();
      if (!m) {
        if (preview) {
          Idiomorph.morph(preview, `<p class="text-[var(--text-muted)] italic">${t('loadingParser')}</p>`, { morphStyle: 'innerHTML' });
        }
        return;
      }
      try {
        const mdContent = useEditorStore.getState().content;
        const processed = processContentForSteem(mdContent);
        let finalHtml = (await m.parse(processed)) as string;
        finalHtml = finalHtml.replace(/<img /g, '<img referrerpolicy="no-referrer" loading="lazy" ');
        
        let isAtBottom = false;
        if (preview) {
          isAtBottom = preview.scrollHeight > 0 && preview.scrollHeight - preview.scrollTop - preview.clientHeight <= 20;
        }
        
        const purifiedHtml = sanitizeHtmlSafe(finalHtml);
        
        if (preview) {
          Idiomorph.morph(preview, purifiedHtml, { morphStyle: 'innerHTML' });
          if (syncScrollEnabled && isAtBottom) {
            requestAnimationFrame(() => {
              preview.scrollTop = preview.scrollHeight;
            });
          }
        }
      } catch (e) {
        console.error("Marked parse error", e);
        if (preview) {
          Idiomorph.morph(preview, `<p class="text-red-500">${t('previewError')}</p>`, { morphStyle: 'innerHTML' });
        }
      }
    };

    if (isFirstRender.current) {
      isFirstRender.current = false;
      updatePreview();
      return;
    }

    const getPreviewDelay = () => {
      if (onDemandSyncEnabled) return 1500;
      const { performanceMode, lowGpuMode } = usePerformanceStore.getState();
      return (performanceMode || lowGpuMode) ? 700 : 300;
    };

    let timer: any;
    if (!isLivePreviewEnabled) updatePreview(); 
    else {
      timer = setTimeout(updatePreview, getPreviewDelay());
    }
    const unsubscribe = useEditorStore.subscribe((state, prevState) => {
      if (state.content !== prevState.content) {
        if (editorMode === 'visual') return;
        if (timer) clearTimeout(timer);
        timer = setTimeout(updatePreview, getPreviewDelay());
      }
    });

    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [t, syncScrollEnabled, isLivePreviewEnabled, onDemandSyncEnabled, lang, editorMode, previewPaneRef, getMarked, isFirstRender]);
}
