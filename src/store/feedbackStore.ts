import { create } from 'zustand';
import { getCurrentTranslation } from '../hooks/useTranslation';

export interface PubLogState {
  msg: string;
  type: 'success' | 'error' | 'loading' | null;
}

export interface SystemDialogConfig {
  type: 'confirm' | 'prompt' | 'alert';
  inputType?: 'text' | 'password';
  title: string;
  message: string;
  resolve: (val: any) => void;
  defaultValue?: string;
  placeholder?: string;
}

// Keep timer handle outside reactive Zustand state to avoid extra renders.
let pubLogTimerId: ReturnType<typeof setTimeout> | null = null;

function clearInternalPubLogTimer() {
  if (pubLogTimerId !== null) {
    clearTimeout(pubLogTimerId);
    pubLogTimerId = null;
  }
}

export interface FeedbackStoreState {
  pubLog: PubLogState;
  systemDialog: SystemDialogConfig | null;

  clearPubLogTimer: () => void;
  setPubLog: (logOrFn: PubLogState | ((prev: PubLogState) => PubLogState)) => void;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  setSystemDialog: (
    dialogOrFn:
      | SystemDialogConfig
      | null
      | ((prev: SystemDialogConfig | null) => SystemDialogConfig | null),
  ) => void;
  confirmDialog: (message: string, title?: string) => Promise<boolean>;
  promptDialog: (
    message: string,
    defaultValue?: string,
    title?: string,
    inputType?: 'text' | 'password',
  ) => Promise<string | null>;
}

export const useFeedbackStore = create<FeedbackStoreState>((set) => {
  const scheduleAutoClear = (msg: string, type: 'success' | 'error' | 'loading' | null) => {
    clearInternalPubLogTimer();
    const timeout = type === 'loading' ? 25000 : 3800;
    pubLogTimerId = setTimeout(() => {
      set((current) => (current.pubLog.msg === msg ? { pubLog: { msg: '', type: null } } : current));
    }, timeout);
  };

  return {
    pubLog: { msg: '', type: null },
    systemDialog: null,

    clearPubLogTimer: clearInternalPubLogTimer,

    setPubLog: (logOrFn) => {
      clearInternalPubLogTimer();
      set((state) => {
        const next = typeof logOrFn === 'function' ? logOrFn(state.pubLog) : logOrFn;
        if (!next || !next.msg) {
          return { pubLog: { msg: '', type: null } };
        }
        scheduleAutoClear(next.msg, next.type);
        return { pubLog: next };
      });
    },

    notify: (msg, type = 'success') => {
      if (!msg) {
        clearInternalPubLogTimer();
        set({ pubLog: { msg: '', type: null } });
        return;
      }
      set((state) => {
        scheduleAutoClear(msg, type);
        if (state.pubLog.msg === msg && state.pubLog.type === type) {
          return state;
        }
        return { pubLog: { msg, type } };
      });
    },

    setSystemDialog: (dialogOrFn) =>
      set((state) => ({
        systemDialog: typeof dialogOrFn === 'function' ? dialogOrFn(state.systemDialog) : dialogOrFn,
      })),

    confirmDialog: (message, title) =>
      new Promise<boolean>((resolve) => {
        set({
          systemDialog: {
            type: 'confirm',
            title: title || getCurrentTranslation('confirm'),
            message,
            resolve,
          },
        });
      }),

    promptDialog: (message, defaultValue = '', title, inputType) =>
      new Promise<string | null>((resolve) => {
        set({
          systemDialog: {
            type: 'prompt',
            title: title || getCurrentTranslation('link'),
            message,
            resolve,
            defaultValue,
            inputType,
          },
        });
      }),
  };
});
