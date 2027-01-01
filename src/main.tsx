// Lightweight globals MUST run before any imports that might inspect them.
// Buffer and @blazeapps/dsteem are lazy-loaded via dsteemLoader.ts on demand.
if (typeof (window as any).global === 'undefined') {
  (window as any).global = window;
}
if (typeof (window as any).process === 'undefined') {
  (window as any).process = { env: {} };
}

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { installBrowserAutofillGuard } from './utils/disableBrowserAutofill';
import { getTranslation, loadLocale, resolveInitialLanguage } from './locales';
import { useFeedbackStore } from './store/feedbackStore';

import './index.css';

const PRELOAD_RELOAD_KEY = 'steem_vite_preload_reload_ts';

if (typeof window !== 'undefined') {
  installBrowserAutofillGuard();
  window.addEventListener('vite:preloadError', (event: Event) => {
    const lang = resolveInitialLanguage().lang;
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (isOffline) {
      event.preventDefault();
      useFeedbackStore.getState().notify(getTranslation(lang, 'modalLoadErrorOffline'), 'error');
      return;
    }

    try {
      const lastTs = Number(sessionStorage.getItem(PRELOAD_RELOAD_KEY) || '0');
      const now = Date.now();
      if (!lastTs || now - lastTs > 15000) {
        sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(now));
        event.preventDefault();
        window.location.reload();
        return;
      }
    } catch {
      // sessionStorage unavailable; fall back to notification
    }

    event.preventDefault();
    useFeedbackStore.getState().notify(getTranslation(lang, 'chunkReloadNotice'), 'error');
  });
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
