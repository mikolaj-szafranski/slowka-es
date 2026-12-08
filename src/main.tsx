import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { ProgressProvider } from './storage/ProgressContext';
import { SettingsProvider } from './storage/SettingsContext';
import './styles.css';

// Service worker (PWA): aplikacja działa offline, a nowa wersja po deployu aktualizuje się sama.
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <ProgressProvider>
        <App />
      </ProgressProvider>
    </SettingsProvider>
  </StrictMode>,
);
