import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getOffsetFromRowCol,
  getRowColFromOffset,
  useEditorStore,
} from '../store/editorStore';
import { useHistoryStore } from '../store/historyStore';
import { useModalStore } from '../store/modalStore';
import { usePublishStore } from '../store/publishStore';
import { useReaderStore, STORAGE_KEY_PINNED_POSTS } from '../store/readerStore';
import type { SteemPost } from '../types';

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

  it('clears pending debounced snapshot when undo(current) or redo(current) receives live state', () => {
    const store = useHistoryStore.getState();
    store.pushSnapshot({ content: 'step-1' }, true);
    store.pushSnapshot({ content: 'step-2' }, true);
    // Start a debounced draft snapshot
    store.pushSnapshot({ content: 'stale-pending-draft' }, false);

    // Undo with explicit live current snapshot must clear pendingSnapshot and cancel timer
    const undone = useHistoryStore.getState().undo({ content: 'live-step-3' });
    expect(undone?.content).toBe('step-2');
    expect(useHistoryStore.getState().future).toHaveLength(1);
    expect(useHistoryStore.getState().future[0]?.content).toBe('live-step-3');

    // Advancing timer must NOT push stale-pending-draft into past
    vi.advanceTimersByTime(1000);
    expect(useHistoryStore.getState().past.map((s) => s.content)).toEqual(['step-1']);

    // Queue another debounced snapshot, then redo with explicit current snapshot
    useHistoryStore.getState().pushSnapshot({ content: 'stale-pending-2' }, false);
    const redone = useHistoryStore.getState().redo({ content: 'step-2' });
    expect(redone?.content).toBe('live-step-3');

    vi.advanceTimersByTime(1000);
    expect(useHistoryStore.getState().past.map((s) => s.content)).toEqual(['step-1', 'step-2']);
  });

  it('groups typing burst via pushTypingPreEdit into single-step undo', () => {
    const store = useHistoryStore.getState();
    store.pushTypingPreEdit({ content: 'before', cursorStart: 6, cursorEnd: 6, mode: 'markdown' });
    store.pushTypingPreEdit({ content: 'before a', cursorStart: 8, cursorEnd: 8, mode: 'markdown' });
    store.pushTypingPreEdit({ content: 'before abc', cursorStart: 10, cursorEnd: 10, mode: 'markdown' });

    // Only the pre-burst snapshot should be recorded
    expect(useHistoryStore.getState().past).toHaveLength(1);
    expect(useHistoryStore.getState().past[0]?.content).toBe('before');

    // 1 Ctrl+Z immediately reverts the whole burst
    const prev = useHistoryStore.getState().undo({ content: 'before abcd', cursorStart: 11, cursorEnd: 11, mode: 'markdown' });
    expect(prev?.content).toBe('before');

    // Next typing after idle starts a fresh burst
    vi.advanceTimersByTime(800);
    useHistoryStore.getState().pushTypingPreEdit({ content: 'before', cursorStart: 6, cursorEnd: 6, mode: 'markdown' });
    expect(useHistoryStore.getState().past).toHaveLength(1);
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

  it('keeps lines synchronized in setContent/updateLine and clamps out-of-range coordinates', () => {
    useEditorStore.getState().setContent('alpha\nbeta\ngamma');
    expect(useEditorStore.getState().lines).toEqual(['alpha', 'beta', 'gamma']);

    useEditorStore.getState().updateLine(1, 'BETA');
    expect(useEditorStore.getState().content).toBe('alpha\nBETA\ngamma');

    // Out-of-bounds negative & excessive indices clamp safely
    expect(getRowColFromOffset('abc\ndef', -10)).toEqual({ row: 0, col: 0 });
    expect(getOffsetFromRowCol('abc\ndef', { row: -2, col: -5 })).toBe(0);
    expect(getOffsetFromRowCol('abc\ndef', { row: 99, col: 99 })).toBe(7);
  });
});

describe('readerStore optimistic votes and compact pinnedPosts index', () => {
  const samplePost: SteemPost = {
    author: 'alice',
    permlink: 'hello-steem',
    category: 'ukraine',
    title: 'Hello Steem',
    body: 'A'.repeat(20000),
    json_metadata: '{}',
    created: '2026-01-01T00:00:00',
    active_votes: [{ voter: 'bob', weight: 5000, percent: 5000 }],
    children: 0,
    parent_author: '',
    parent_permlink: 'ukraine',
  };

  beforeEach(() => {
    localStorage.clear();
    useReaderStore.getState().clearPinnedPosts();
  });

  it('updates vote weight on re-vote (50% -> 100%) and removes vote on unvote (0%)', () => {
    const store = useReaderStore.getState();

    // Re-vote 50% -> 100%
    const revoted = store.applyOptimisticVoteToPosts([samplePost], 'alice', 'hello-steem', 10000, 'Bob');
    expect(revoted[0].active_votes).toEqual([{ voter: 'bob', weight: 10000, percent: 10000 }]);

    // Unvote 0%
    const unvoted = store.applyOptimisticVoteToPosts(revoted, 'alice', 'hello-steem', 0, 'bob');
    expect(unvoted[0].active_votes).toEqual([]);

    // Same for comments map
    const commentMap = {
      'root/post': [{ ...samplePost, author: 'carol', permlink: 'c1', active_votes: [{ voter: 'bob', weight: 2500, percent: 2500 }] }],
    };
    const revotedComments = store.applyOptimisticVoteToComments(commentMap, 'carol', 'c1', 10000, 'bob');
    expect(revotedComments['root/post'][0].active_votes[0].percent).toBe(10000);
    const unvotedComments = store.applyOptimisticVoteToComments(revotedComments, 'carol', 'c1', 0, 'bob');
    expect(unvotedComments['root/post'][0].active_votes).toEqual([]);
  });

  it('stores compact metadata index in localStorage for pinnedPosts instead of full 20KB body', () => {
    useReaderStore.getState().togglePinPost(samplePost);
    expect(useReaderStore.getState().pinnedPosts).toHaveLength(1);
    const raw = localStorage.getItem(STORAGE_KEY_PINNED_POSTS) || '';
    expect(raw.length).toBeGreaterThan(0);
    expect(raw.length).toBeLessThan(1000);
  });
});
