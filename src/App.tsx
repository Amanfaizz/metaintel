import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { Overview } from './pages/Overview';
import { DocumentExplorer } from './pages/DocumentExplorer';
import { MetadataExtraction } from './pages/MetadataExtraction';
import { TokenizationLab } from './pages/TokenizationLab';
import { Preprocessing } from './pages/Preprocessing';
import { Evaluation } from './pages/Evaluation';
import { DatasetManager } from './pages/DatasetManager';
import { Settings } from './pages/Settings';

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<Overview />} />
            <Route path="/explorer" element={<DocumentExplorer />} />
            <Route path="/extraction" element={<MetadataExtraction />} />
            <Route path="/tokenization" element={<TokenizationLab />} />
            <Route path="/preprocessing" element={<Preprocessing />} />
            <Route path="/evaluation" element={<Evaluation />} />
            <Route path="/dataset" element={<DatasetManager />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
