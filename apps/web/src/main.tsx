import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSupabaseDbAdapter } from './adapters/supabaseClient';
import './i18n';
import './index.css';
import App from './App';

registerSupabaseDbAdapter();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// Register offline-first PWA service worker for rural deployment caching
const isProd = (import.meta as unknown as { env?: { PROD?: boolean } }).env?.PROD === true;
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && isProd) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service worker registration skipped on unsupported origins
    });
  });
}
