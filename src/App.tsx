import { ReactFlowProvider } from '@xyflow/react';
import React from 'react';
import { PatchCanvas } from './components/canvas/PatchCanvas';
import { ModulePalette } from './components/layout/ModulePalette';
import { TopBar } from './components/layout/TopBar';

export const App: React.FC = () => {
  return (
    <ReactFlowProvider>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0b0d11] text-slate-100">
        <TopBar />
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <ModulePalette />
          <PatchCanvas />
        </div>
      </div>
    </ReactFlowProvider>
  );
};

export default App;
