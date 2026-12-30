import React from 'react';
import {
  ReaderActionsContext,
  type ReaderActionsContextValue,
} from './readerActionsContextCore';

export type { ReaderActionsContextValue };

export const ReaderActionsProvider: React.FC<{
  value: ReaderActionsContextValue;
  children: React.ReactNode;
}> = ({ value, children }) => {
  return (
    <ReaderActionsContext.Provider value={value}>
      {children}
    </ReaderActionsContext.Provider>
  );
};
