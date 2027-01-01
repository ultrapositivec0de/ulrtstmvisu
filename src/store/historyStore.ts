import { create } from 'zustand';

export interface HistorySnapshot {
  content: string;
  cursorStart?: number;
  cursorEnd?: number;
  mode?: 'markdown' | 'visual';
  timestamp: number;
}

export interface HistoryStoreState {
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  maxHistory: number;
  canUndo: boolean;
  canRedo: boolean;
  isRestoring: boolean;

  // Actions
  setIsRestoring: (val: boolean) => void;
  pushSnapshot: (
    snapshot: Omit<HistorySnapshot, 'timestamp'>,
    immediate?: boolean
  ) => void;
  pushTypingPreEdit: (
    snapshot: Omit<HistorySnapshot, 'timestamp'>,
    idleMs?: number
  ) => void;
  undo: (currentSnapshot?: Omit<HistorySnapshot, 'timestamp'>) => HistorySnapshot | null;
  redo: (currentSnapshot?: Omit<HistorySnapshot, 'timestamp'>) => HistorySnapshot | null;
  clearHistory: () => void;
}

export const useHistoryStore = create<HistoryStoreState>((set, get) => {
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingSnapshot: HistorySnapshot | null = null;
  let typingBurstActive = false;
  let typingBurstTimer: ReturnType<typeof setTimeout> | null = null;

  const cancelDebounce = () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  };

  const cancelTypingBurst = () => {
    typingBurstActive = false;
    if (typingBurstTimer) {
      clearTimeout(typingBurstTimer);
      typingBurstTimer = null;
    }
  };

  const commitSnapshot = (snap: HistorySnapshot) => {
    const { past, maxHistory } = get();

    // Do not push identical consecutive snapshots
    if (past.length > 0 && past[past.length - 1].content === snap.content) {
      return;
    }

    const updatedPast = [...past.slice(-(maxHistory - 1)), snap];
    set({
      past: updatedPast,
      future: [], // New user action invalidates Redo stack
      canUndo: updatedPast.length > 0,
      canRedo: false,
    });
  };

  return {
    past: [],
    future: [],
    maxHistory: 50,
    canUndo: false,
    canRedo: false,
    isRestoring: false,

    setIsRestoring: (val) => set({ isRestoring: val }),

    pushSnapshot: (snapshotInput, immediate = false) => {
      if (get().isRestoring) return;
      const newSnapshot: HistorySnapshot = {
        ...snapshotInput,
        timestamp: Date.now(),
      };

      cancelDebounce();

      if (immediate) {
        pendingSnapshot = null;
        cancelTypingBurst();
        commitSnapshot(newSnapshot);
      } else {
        pendingSnapshot = newSnapshot;
        debounceTimer = setTimeout(() => {
          const toCommit = pendingSnapshot;
          pendingSnapshot = null;
          debounceTimer = null;
          if (toCommit) {
            commitSnapshot(toCommit);
          }
        }, 750);
      }
    },

    pushTypingPreEdit: (snapshotInput, idleMs = 750) => {
      if (get().isRestoring) return;
      cancelDebounce();
      pendingSnapshot = null;

      if (!typingBurstActive) {
        typingBurstActive = true;
        commitSnapshot({
          ...snapshotInput,
          timestamp: Date.now(),
        });
      }

      if (typingBurstTimer) {
        clearTimeout(typingBurstTimer);
      }
      typingBurstTimer = setTimeout(() => {
        typingBurstActive = false;
        typingBurstTimer = null;
      }, idleMs);
    },

    undo: (currentSnapshotInput) => {
      cancelDebounce();
      cancelTypingBurst();
      const flushedPending = pendingSnapshot;
      pendingSnapshot = null;

      const { past, future } = get();
      if (past.length === 0) return null;

      const previousSnapshot = past[past.length - 1];
      const newPast = past.slice(0, past.length - 1);

      let newFuture = future;
      if (currentSnapshotInput) {
        const currentSnap: HistorySnapshot = {
          ...currentSnapshotInput,
          timestamp: Date.now(),
        };
        newFuture = [currentSnap, ...future];
      } else if (flushedPending) {
        newFuture = [flushedPending, ...future];
      }

      set({
        past: newPast,
        future: newFuture,
        canUndo: newPast.length > 0,
        canRedo: newFuture.length > 0,
      });

      return previousSnapshot;
    },

    redo: (currentSnapshotInput) => {
      cancelDebounce();
      cancelTypingBurst();
      pendingSnapshot = null;

      const { past, future, maxHistory } = get();
      if (future.length === 0) return null;

      const nextSnapshot = future[0];
      const newFuture = future.slice(1);

      let newPast = past;
      if (currentSnapshotInput) {
        const currentSnap: HistorySnapshot = {
          ...currentSnapshotInput,
          timestamp: Date.now(),
        };
        newPast = [...past.slice(-(maxHistory - 1)), currentSnap];
      }

      set({
        past: newPast,
        future: newFuture,
        canUndo: newPast.length > 0,
        canRedo: newFuture.length > 0,
      });

      return nextSnapshot;
    },

    clearHistory: () => {
      cancelDebounce();
      cancelTypingBurst();
      pendingSnapshot = null;
      set({
        past: [],
        future: [],
        canUndo: false,
        canRedo: false,
        isRestoring: false,
      });
    },
  };
});
