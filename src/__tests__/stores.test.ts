import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getOffsetFromRowCol,
  getRowColFromOffset,
  useEditorStore,
} from '../store/editorStore';
import { useHistoryStore } from '../store/historyStore';
import { useModalStore } from '../store/modalStore';
import { usePublishStore } from '../store/publishStore';

describe('historyStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useHistoryStore.getState().clearHistory();
  });

  afterEach(() => {
    useHistoryStore.getState().clearHistory();
    vi.useRealTimers();
  });

  it('supports immediate undo/redo stack and clears future on new push', () => {
    const store = useHistoryStore.getState();
    store.pushSnapshot({ content: 'v1' }, true);
    store.pushSnapshot({ content: 'v2' }, true);

    expect(useHistoryStore.getState().canUndo).toBe(true);
    expect(useHistoryStore.getState().canRedo).toBe(false);

    const undone = useHistoryStore.getState().undo({ content: 'v3' });
    expect(undone?.content).toBe('v2');
    expect(useHistoryStore.getState().canRedo).toBe(true);

    const redone = useHistoryStore.getState().redo({ content: 'v2' });
    expect(redone?.content).toBe('v3');

    // New action clears redo branch
    useHistoryStore.getState().undo({ content: 'v3' });
    useHistoryStore.getState().pushSnapshot({ content: 'v2-branch' }, true);
    expect(useHistoryStore.getState().canRedo).toBe(false);
    expect(useHistoryStore.getState().future).toHaveLength(0);
  });

  it('debounces snapshots and flushes pending snapshot on undo', () => {
    useHistoryStore.getState().pushSnapshot({ content: 'base' }, true);
    useHistoryStore.getState().pushSnapshot({ content: 'draft-debounced' }, false);

    // Not committed yet before 750ms
    expect(useHistoryStore.getState().past).toHaveLength(1);

    // Undo flushes pendingSnapshot into future stack
    const prev = useHistoryStore.getState().undo();
    expect(prev?.content).toBe('base');
    expect(useHistoryStore.getState().future[0]?.content).toBe('draft-debounced');

    // Debounce commit path
    useHistoryStore.getState().pushSnapshot({ content: 'after-timer' }, false);
    vi.advanceTimersByTime(800);
    expect(useHistoryStore.getState().past.at(-1)?.content).toBe('after-timer');
  });

  it('enforces maxHistory limit', () => {
    const max = useHistoryStore.getState().maxHistory;
    for (let i = 0; i < max + 15; i++) {
      useHistoryStore.getState().pushSnapshot({ content: `snap-${i}` }, true);
    }
    const { past } = useHistoryStore.getState();
    expect(past).toHaveLength(max);
    expect(past[0].content).toBe('snap-15');
    expect(past[past.length - 1].content).toBe(`snap-${max + 14}`);
  });
});

describe('modalStore', () => {
  beforeEach(() => {
    useModalStore.getState().closeAllModals();
  });

  it('opens, tracks previous modal, closes selectively, and closes all overlays', () => {
    useModalStore.getState().openModal('settings', { tab: 'general' });
    expect(useModalStore.getState().activeModal).toBe('settings');
    expect(useModalStore.getState().modalParams).toEqual({ tab: 'general' });

    useModalStore.getState().openModal('drafts');
    expect(useModalStore.getState().activeModal).toBe('drafts');
    expect(useModalStore.getState().previousModal).toBe('settings');

    // Closing a different modal name leaves active modal open
    useModalStore.getState().closeModal('settings');
    expect(useModalStore.getState().activeModal).toBe('drafts');

    useModalStore.getState().setIsSMenuOpen(true);
    useModalStore.getState().setIsTableSelectorOpen(true);
    useModalStore.getState().setIsAudioPresetsModalOpen(true);

    useModalStore.getState().closeAllModals();
    const state = useModalStore.getState();
    expect(state.activeModal).toBeNull();
    expect(state.previousModal).toBeNull();
    expect(state.modalParams).toEqual({});
    expect(state.isSMenuOpen).toBe(false);
    expect(state.isTableSelectorOpen).toBe(false);
    expect(state.isAudioPresetsModalOpen).toBe(false);
  });
});

describe('publishStore', () => {
  beforeEach(() => {
    localStorage.clear();
    usePublishStore.getState().resetPublishDraftMeta();
    usePublishStore.getState().setQuickTags(['steem', 'blog']);
  });

  it('updates and resets draft metadata and pins unique sanitized tags', () => {
    usePublishStore.getState().setPubTitle('My Post');
    usePublishStore.getState().setPubTags('steem blog');
    expect(usePublishStore.getState().pubTitle).toBe('My Post');
    expect(usePublishStore.getState().pubTags).toBe('steem blog');

    usePublishStore.getState().pinTag('Ukraine!');
    expect(usePublishStore.getState().quickTags).toContain('ukraine');

    // Duplicate tag should not be added twice
    usePublishStore.getState().pinTag('ukraine');
    expect(
      usePublishStore.getState().quickTags.filter((t) => t === 'ukraine'),
    ).toHaveLength(1);

    usePublishStore.getState().resetPublishDraftMeta();
    expect(usePublishStore.getState().pubTitle).toBe('');
    expect(usePublishStore.getState().pubTags).toBe('');
  });

  it('persists autoInbox preference to localStorage', () => {
    usePublishStore.getState().handleSetAutoInbox(true);
    expect(usePublishStore.getState().autoInbox).toBe(true);
    const saved = JSON.parse(localStorage.getItem('steem_reader_config_v1') || '{}');
    expect(saved.autoShowInbox).toBe(true);
  });
});

describe('editorStore cursor offset helpers', () => {
  it('converts accurately between offset and row/col coordinates', () => {
    const text = 'hello\nworld!\nend';

    expect(getRowColFromOffset(text, 0)).toEqual({ row: 0, col: 0 });
    expect(getRowColFromOffset(text, 5)).toEqual({ row: 0, col: 5 });
    expect(getRowColFromOffset(text, 6)).toEqual({ row: 1, col: 0 });
    expect(getRowColFromOffset(text, 10)).toEqual({ row: 1, col: 4 });
    expect(getRowColFromOffset(text, 999)).toEqual({ row: 2, col: 3 });

    for (let i = 0; i <= text.length; i++) {
      const pos = getRowColFromOffset(text, i);
      expect(getOffsetFromRowCol(text, pos)).toBe(i);
    }

    useEditorStore.getState().setLines(['line1', 'line2']);
    expect(useEditorStore.getState().content).toBe('line1\nline2');
  });
});
