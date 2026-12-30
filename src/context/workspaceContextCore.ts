import { createContext } from 'react';
import type { WorkspaceContextValue } from '../hooks/useAppBootstrap';

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);
