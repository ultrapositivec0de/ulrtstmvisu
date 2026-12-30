import { createContext, useContext } from 'react';
import type { useReaderOrchestration } from '../hooks/reader/useReaderOrchestration';

export type ReaderActionsContextValue = ReturnType<typeof useReaderOrchestration>;

export const ReaderActionsContext = createContext<ReaderActionsContextValue | null>(null);

export function useReaderActionsContext(): ReaderActionsContextValue {
  const ctx = useContext(ReaderActionsContext);
  if (!ctx) {
    throw new Error('useReaderActionsContext must be used inside ReaderActionsProvider');
  }
  return ctx;
}
