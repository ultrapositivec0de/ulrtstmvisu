import React from 'react';
import { Buffer } from 'buffer';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { AppWorkspaceHost } from './components/screens';

// Global environment setup
if (typeof window !== 'undefined') {
  (window as any).Buffer = Buffer;
}

function App() {
  return (
    <WorkspaceProvider>
      <AppWorkspaceHost />
    </WorkspaceProvider>
  );
}

export default App;
