import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.hoisted(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    });
  }
});

vi.mock('idb-keyval', () => {
  const mem = new Map<string, unknown>();
  return {
    get: vi.fn(async (key: string) => mem.get(key)),
    set: vi.fn(async (key: string, val: unknown) => { mem.set(key, val); }),
    del: vi.fn(async (key: string) => { mem.delete(key); }),
    clear: vi.fn(async () => { mem.clear(); }),
    keys: vi.fn(async () => Array.from(mem.keys())),
    createStore: vi.fn(() => ({})),
  };
});

import { loadLocale } from '../locales';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import App from '../App';

describe('App runtime mount smoke test', () => {
  let container: HTMLDivElement;
  let root: Root | null = null;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await loadLocale('uk');

    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }

    if (typeof globalThis.IntersectionObserver === 'undefined') {
      globalThis.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof IntersectionObserver;
    }

    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = vi.fn();
    }

    container = document.createElement('div');
    container.id = 'root';
    document.body.appendChild(container);

    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
    container.remove();
    consoleErrorSpy.mockRestore();
  });

  it('mounts <App /> cleanly inside <ErrorBoundary> without uncaught errors', async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(
        <ErrorBoundary>
          <App />
        </ErrorBoundary>,
      );
    });

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    const header = container.querySelector('#main-header');
    expect(header).not.toBeNull();
    expect(container.textContent).not.toContain('uiErrorTitle');
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
