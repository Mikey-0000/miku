// MIKU OS entry point — developer credit: @Mikey0000
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { initInstallPrompt, registerServiceWorker } from './services/pwa';
import './styles/index.css';

initInstallPrompt();
registerServiceWorker();

const el = document.getElementById('root');
if (!el) throw new Error('Missing #root');
createRoot(el).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
