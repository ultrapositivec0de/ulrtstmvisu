import { useContext } from 'react';
import { WorkspaceContext } from '../context/workspaceContextCore';
import type { WorkspaceContextValue } from './useAppBootstrap';

export function useWorkspaceContext(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspaceContext must be used within a WorkspaceProvider');
  }
  return ctx;
}
