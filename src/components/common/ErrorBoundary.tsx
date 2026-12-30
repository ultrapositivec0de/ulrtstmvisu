import React, { Component, ErrorInfo, ReactNode } from 'react';
import { getTranslation, readEffectiveStoredLanguage } from '../../locales';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

// Keep strictly non-critical cache/UI state keys only; never touch drafts, settings, or vaults.
const SAFE_UI_CACHE_KEYS = [
  'steem_visual_html_is_stale',
  'steem_editor_save_temp_visual_html',
  'steem_cached_gallery_sort',
  'steem_vote_logs',
  'steem_cached_posts',
  'steem_cached_curation_posts',
  'steem_gallery_cache_results',
  'steem_editor_scroll',
  'steem_editor_cursor',
] as const;

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in React tree:', error, errorInfo);
  }

  private handleSafeReload = () => {
    window.location.reload();
  };

  private handleClearUiCacheAndReload = () => {
    try {
      for (const key of SAFE_UI_CACHE_KEYS) {
        localStorage.removeItem(key);
      }
    } catch (storageError) {
      console.warn('Failed to clear non-critical UI cache keys:', storageError);
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      const lang = readEffectiveStoredLanguage();

      return (
        <div className="min-h-screen overscroll-contain bg-[var(--bg-main)] text-[var(--text-main)] flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md w-full p-6 bg-[var(--bg-card)] border border-[var(--border-color)] rounded-2xl space-y-4 shadow-xl">
            <h2 className="text-xl font-bold text-red-500">{getTranslation(lang, 'uiErrorTitle')}</h2>
            <p className="text-xs text-[var(--text-muted)] break-words">
              {this.state.error?.message || getTranslation(lang, 'uiErrorUnknown')}
            </p>
            <p className="text-xs text-[var(--text-muted)] bg-[var(--bg-main)]/60 border border-[var(--border-color)] rounded-xl p-3">
              {getTranslation(lang, 'uiErrorDataSafeHint')}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
              <button
                type="button"
                onClick={this.handleSafeReload}
                className="px-4 py-2.5 bg-[var(--accent)] hover:opacity-90 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                {getTranslation(lang, 'uiErrorReloadBtn')}
              </button>
              <button
                type="button"
                onClick={this.handleClearUiCacheAndReload}
                className="px-4 py-2.5 bg-[var(--bg-main)] hover:bg-[var(--bg-card-hover)] text-[var(--text-main)] border border-[var(--border-color)] rounded-xl text-xs font-semibold transition-all cursor-pointer"
              >
                {getTranslation(lang, 'uiErrorClearCacheBtn')}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
