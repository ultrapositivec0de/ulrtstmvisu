import { useFeedbackStore, type SystemDialogConfig } from '../store/feedbackStore';
import type { TranslationKey } from '../locales';

export type { SystemDialogConfig };

export interface UseDialogsOptions {
  t?: (key: TranslationKey) => string;
}

/**
 * Thin compatibility facade backed by `useFeedbackStore`.
 */
export function useDialogs(_options: UseDialogsOptions = {}) {
  const systemDialog = useFeedbackStore((s) => s.systemDialog);
  const setSystemDialog = useFeedbackStore((s) => s.setSystemDialog);
  const confirmDialog = useFeedbackStore((s) => s.confirmDialog);
  const promptDialog = useFeedbackStore((s) => s.promptDialog);

  return {
    systemDialog,
    setSystemDialog,
    confirmDialog,
    promptDialog,
  };
}
