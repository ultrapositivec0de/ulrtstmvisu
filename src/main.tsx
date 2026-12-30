import { Buffer } from 'buffer';

// Polyfills MUST run before any other imports that might depend on them
if (typeof (window as any).global === 'undefined') {
  (window as any).global = window;
}
if (typeof (window as any).Buffer === 'undefined') {
  (window as any).Buffer = Buffer;
}
if (typeof (window as any).process === 'undefined') {
  (window as any).process = { env: {} };
}

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { installBrowserAutofillGuard } from './utils/disableBrowserAutofill';
import { loadLocale, resolveInitialLanguage } from './locales';

import './index.css';

if (typeof window !== 'undefined') {
  installBrowserAutofillGuard();
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    (window as any).__steemDeferredInstallPrompt = e;
    window.dispatchEvent(new CustomEvent('steem_pwa_prompt_ready', { detail: e }));
  });
  window.addEventListener('appinstalled', () => {
    (window as any).__steemDeferredInstallPrompt = null;
    window.dispatchEvent(new Event('steem_pwa_app_installed'));
  });
}

const initialLocale = resolveInitialLanguage().lang;

void loadLocale(initialLocale)
  .catch(() => loadLocale('uk').catch(() => ({})))
  .finally(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StrictMode>,
    );
  });
