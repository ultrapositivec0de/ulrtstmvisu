import React from 'react';
import { useAppBootstrap } from '../hooks/useAppBootstrap';
import { WorkspaceContext } from './workspaceContextCore';

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const value = useAppBootstrap();
  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
};
