import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/styles.css';
import { App } from './ui/App';
import { applyTheme } from './ui/lib/theme';
import { startPwa, trackInstall } from './ui/lib/pwa';

applyTheme(); // before the first render, so the saved theme never flashes
trackInstall(window); // the install offer can arrive before Settings is opened
startPwa();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
