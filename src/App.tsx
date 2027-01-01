import React from 'react';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { AppWorkspaceHost } from './components/screens';

function App() {
  return (
    <WorkspaceProvider>
      <AppWorkspaceHost />
    </WorkspaceProvider>
  );
}

export default App;
