import { useCallback, useRef } from 'react';
import { getRowColFromOffset, useEditorStore } from '../../store';
import { useHistoryStore, type HistorySnapshot } from '../../store/historyStore';
import { htmlToMarkdown } from '../../lib/editorSync';
import {
  saveAutosaveMarkdown,
  saveEditorCursor,
  setVisualHtmlStale,
} from '../../services/editor/editorPersistence';

export interface UseEditorHistoryOptions {
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  editorMode: 'visual' | 'markdown' | 'reading';
  isSyncingRef: React.MutableRefObject<boolean>;
  lastSyncContentRef: React.MutableRefObject<string>;
  cursorPositionRef: React.MutableRefObject<{ start: number; end: number } | null>;
  syncCursorMarkdownToVisual: (options?: { skipAutoScroll?: boolean; preventFocus?: boolean }) => Promise<void>;
  syncCursorVisualToMarkdown: () => { md: string; start?: number; end?: number } | null;
  updateWysiwygEmptyStatus: (targetEl?: HTMLElement | null) => void;
}

export function useEditorHistory({
  editorRef,
  wysiwygRef,
  editorMode,
  isSyncingRef,
  lastSyncContentRef,
  cursorPositionRef,
  syncCursorMarkdownToVisual,
  syncCursorVisualToMarkdown,
  updateWysiwygEmptyStatus,
}: UseEditorHistoryOptions) {
  const isRestoringHistoryRef = useRef(false);

  const captureCurrentSnapshot = useCallback((): Omit<HistorySnapshot, 'timestamp'> => {
    const storeState = useEditorStore.getState();

    if (editorMode === 'markdown') {
      const ta = editorRef.current;
      const content = ta ? ta.value : storeState.content;
      const start = ta?.selectionStart ?? cursorPositionRef.current?.start ?? storeState.selectionStart ?? 0;
      const end = ta?.selectionEnd ?? cursorPositionRef.current?.end ?? storeState.selectionEnd ?? start;
      return {
        content,
        cursorStart: Math.min(Math.max(0, start), content.length),
        cursorEnd: Math.min(Math.max(0, end), content.length),
        mode: 'markdown',
      };
    }

    if (editorMode === 'visual' && wysiwygRef.current) {
      const synced = syncCursorVisualToMarkdown();
      const content = synced?.md ?? htmlToMarkdown(wysiwygRef.current.innerHTML);
      const start = synced?.start ?? cursorPositionRef.current?.start ?? storeState.selectionStart ?? 0;
      const end = synced?.end ?? cursorPositionRef.current?.end ?? storeState.selectionEnd ?? start;
      return {
        content,
        cursorStart: Math.min(Math.max(0, start), content.length),
        cursorEnd: Math.min(Math.max(0, end), content.length),
        mode: 'visual',
      };
    }

    const fallbackStart = cursorPositionRef.current?.start ?? storeState.selectionStart ?? 0;
    const fallbackEnd = cursorPositionRef.current?.end ?? storeState.selectionEnd ?? fallbackStart;
    return {
      content: storeState.content,
      cursorStart: Math.min(Math.max(0, fallbackStart), storeState.content.length),
      cursorEnd: Math.min(Math.max(0, fallbackEnd), storeState.content.length),
      mode: editorMode === 'visual' ? 'visual' : 'markdown',
    };
  }, [cursorPositionRef, editorMode, editorRef, syncCursorVisualToMarkdown, wysiwygRef]);

  const recordBeforeMutation = useCallback(
    (immediate = true) => {
      if (isRestoringHistoryRef.current || isSyncingRef.current || useHistoryStore.getState().isRestoring) {
        return;
      }
      const snapshot = captureCurrentSnapshot();
      useHistoryStore.getState().pushSnapshot(snapshot, immediate);
    },
    [captureCurrentSnapshot, isSyncingRef],
  );

  const applySnapshot = useCallback(
    async (snapshot: HistorySnapshot) => {
      isRestoringHistoryRef.current = true;
      isSyncingRef.current = true;
      useHistoryStore.getState().setIsRestoring(true);

      try {
        const content = snapshot.content ?? '';
        const safeStart = Math.min(Math.max(0, snapshot.cursorStart ?? content.length), content.length);
        const safeEnd = Math.min(Math.max(0, snapshot.cursorEnd ?? safeStart), content.length);
        const rowCol = getRowColFromOffset(content, safeStart);

        cursorPositionRef.current = { start: safeStart, end: safeEnd };
        lastSyncContentRef.current = content;

        const store = useEditorStore.getState();
        store.setContent(content);
        store.setSelection(safeStart, safeEnd);
        store.setCursor(rowCol);

        saveAutosaveMarkdown(content);
        saveEditorCursor(safeStart, safeEnd);
        setVisualHtmlStale(editorMode !== 'visual');

        if (editorMode === 'markdown' && editorRef.current) {
          const ta = editorRef.current;
          if (ta.value !== content) {
            ta.value = content;
          }
          ta.focus({ preventScroll: true });
          ta.setSelectionRange(safeStart, safeEnd);
        } else if (editorMode === 'visual' && wysiwygRef.current) {
          await syncCursorMarkdownToVisual({ skipAutoScroll: false, preventFocus: false });
          if (wysiwygRef.current) {
            updateWysiwygEmptyStatus(wysiwygRef.current);
          }
        }
      } finally {
        setTimeout(() => {
          isRestoringHistoryRef.current = false;
          isSyncingRef.current = false;
          useHistoryStore.getState().setIsRestoring(false);
        }, 0);
      }
    },
    [
      cursorPositionRef,
      editorMode,
      editorRef,
      isSyncingRef,
      lastSyncContentRef,
      syncCursorMarkdownToVisual,
      updateWysiwygEmptyStatus,
      wysiwygRef,
    ],
  );

  const performUndo = useCallback(async () => {
    if (isRestoringHistoryRef.current || useHistoryStore.getState().isRestoring) return false;
    const current = captureCurrentSnapshot();
    const prevSnapshot = useHistoryStore.getState().undo(current);
    if (!prevSnapshot) return false;
    await applySnapshot(prevSnapshot);
    return true;
  }, [applySnapshot, captureCurrentSnapshot]);

  const performRedo = useCallback(async () => {
    if (isRestoringHistoryRef.current || useHistoryStore.getState().isRestoring) return false;
    const current = captureCurrentSnapshot();
    const nextSnapshot = useHistoryStore.getState().redo(current);
    if (!nextSnapshot) return false;
    await applySnapshot(nextSnapshot);
    return true;
  }, [applySnapshot, captureCurrentSnapshot]);

  return {
    isRestoringHistoryRef,
    captureCurrentSnapshot,
    recordBeforeMutation,
    performUndo,
    performRedo,
  };
}
