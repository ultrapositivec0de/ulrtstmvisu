import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  computeAutoBrowserBottomInset,
  resolveEffectiveBrowserBottomInset,
  clampManualBrowserBottomInset,
} from '../services/device/viewportProbeService';
import { isGeckoMobileUserAgent } from '../services/device/deviceService';
import {
  calculateEditorBottomReserved,
  calculateVisibleEditorHeight,
  calculateCaretScrollTop,
  getMiniGalleryBottomStyle,
} from '../lib/viewportLayout';
import {
  getEditorBottomClearanceValue,
  getEditorBottomSpacingClass,
} from '../components/editor/editorPaneTypes';
import {
  DEFAULT_FLOAT_TOOLS,
  STORAGE_KEY_FLOAT_CONFIG,
  STORAGE_KEY_FLOAT_UNDO_MIGRATION,
  STORAGE_KEY_FLOAT_UNDO_CENTER_MIGRATION,
  loadInitialEnabledTools,
  useUiOverlayStore,
} from '../store/uiOverlayStore';
import { useHistoryStore } from '../store/historyStore';
import { useModalStore } from '../store/modalStore';
import { TamedWidget } from '../components/editor/TamedWidget';

describe('viewportProbeService bottom inset detection', () => {
  it('detects Chrome Android bottom address bar via visualViewport delta', () => {
    const inset = computeAutoBrowserBottomInset({
      innerH: 800,
      vvHeight: 744,
      vvOffsetTop: 0,
      supportsDvh: true,
      isKeyboardOpen: false,
    });
    expect(inset).toBe(56);
  });

  it('detects Waterfox / GeckoView bottom toolbar via fixed vs dvh discrepancy', () => {
    const inset = computeAutoBrowserBottomInset({
      innerH: 800,
      vvHeight: 800,
      vvOffsetTop: 0,
      lvhPx: 800,
      dvhPx: 740,
      fixedBottomY: 800,
      supportsDvh: true,
      isKeyboardOpen: false,
    });
    expect(inset).toBe(60);
  });

  it('ignores sub-2px rounding noise and >160px keyboard-like anomalies', () => {
    expect(
      computeAutoBrowserBottomInset({
        innerH: 800,
        vvHeight: 799,
        vvOffsetTop: 0,
        supportsDvh: true,
        isKeyboardOpen: false,
      })
    ).toBe(0);

    expect(
      computeAutoBrowserBottomInset({
        innerH: 800,
        vvHeight: 500,
        vvOffsetTop: 0,
        supportsDvh: true,
        isKeyboardOpen: false,
      })
    ).toBe(0);
  });

  it('falls back cleanly to manual inset when GeckoView engine reports 0', () => {
    const autoInset = computeAutoBrowserBottomInset({
      innerH: 800,
      vvHeight: 800,
      vvOffsetTop: 0,
      lvhPx: 800,
      dvhPx: 800,
      fixedBottomY: 800,
      supportsDvh: true,
      isKeyboardOpen: false,
    });
    expect(autoInset).toBe(0);

    const effective = resolveEffectiveBrowserBottomInset({
      autoInset,
      mode: 'manual',
      manualInsetPx: 56,
      isStandalonePwa: false,
      isKeyboardOpen: false,
    });
    expect(effective).toBe(56);
    expect(clampManualBrowserBottomInset(250)).toBe(120);
    expect(clampManualBrowserBottomInset(-10)).toBe(0);
  });

  it('keeps browser bottom inset at 0 in standalone PWA auto mode even on Gecko UA', () => {
    const effective = resolveEffectiveBrowserBottomInset({
      autoInset: 56,
      mode: 'auto',
      manualInsetPx: 0,
      isStandalonePwa: true,
      isKeyboardOpen: false,
    });
    expect(effective).toBe(0);

    expect(
      isGeckoMobileUserAgent(
        'Mozilla/5.0 (Android 14; Mobile; rv:128.0) Gecko/128.0 Firefox/128.0 Waterfox/6.4',
        true
      )
    ).toBe(true);
    expect(
      isGeckoMobileUserAgent(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36',
        true
      )
    ).toBe(false);
    expect(
      isGeckoMobileUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0',
        false
      )
    ).toBe(false);
  });

  it('returns 0 browserBottomInset when virtual keyboard is open', () => {
    expect(
      computeAutoBrowserBottomInset({
        innerH: 800,
        vvHeight: 744,
        vvOffsetTop: 0,
        supportsDvh: true,
        isKeyboardOpen: true,
      })
    ).toBe(0);

    expect(
      resolveEffectiveBrowserBottomInset({
        autoInset: 56,
        mode: 'manual',
        manualInsetPx: 64,
        isStandalonePwa: false,
        isKeyboardOpen: true,
      })
    ).toBe(0);
  });
});

describe('unified editor bottom clearance and calculateCaretScrollTop', () => {
  it('uses actualWidgetHeight in calculateEditorBottomReserved on desktop and mobile', () => {
    // Desktop normal: bottom-4 (16px) + actualWidgetHeight (48px) + default gap (16px) = 80px
    expect(
      calculateEditorBottomReserved({
        isMobile: false,
        isKeyboardOpen: false,
        widgetPos: 'bottom',
        actualWidgetHeight: 48,
      })
    ).toBe(80);

    // Desktop fullscreen: footer (32px) + gap (12px) + actualWidgetHeight (48px) + clearance (16px) = 108px
    expect(
      calculateEditorBottomReserved({
        isMobile: false,
        isKeyboardOpen: false,
        widgetPos: 'bottom',
        actualWidgetHeight: 48,
        isFullscreen: true,
      })
    ).toBe(108);

    // Mobile portrait with bottom bar visible (EditorPane already padded above bottom bar)
    expect(
      calculateEditorBottomReserved({
        isMobile: true,
        isKeyboardOpen: false,
        widgetPos: 'bottom',
        actualWidgetHeight: 52,
        showMobileBottomBar: true,
        browserBottomInset: 56,
      })
    ).toBe(8 + 52 + 16);

    // Mobile fullscreen includes browserBottomInset directly
    expect(
      calculateEditorBottomReserved({
        isMobile: true,
        isKeyboardOpen: false,
        widgetPos: 'bottom',
        actualWidgetHeight: 52,
        isFullscreen: true,
        browserBottomInset: 56,
      })
    ).toBe(56 + 8 + 52 + 16);

    // Keyboard open on any device
    expect(
      calculateEditorBottomReserved({
        isMobile: true,
        isKeyboardOpen: true,
        keyboardOffset: 280,
        widgetPos: 'bottom',
        actualWidgetHeight: 48,
      })
    ).toBe(280 + 8 + 48 + 16);
  });

  it('eliminates double pb + mb classes and exposes unified clearance formula', () => {
    const cls = getEditorBottomSpacingClass(false, 'bottom', false, false);
    expect(cls).toContain('mb-0');
    expect(cls).not.toContain('mb-[5.5rem]');
    expect(cls).not.toContain('lg:mb-8');
    expect(
      getEditorBottomClearanceValue({
        isKeyboardOpen: false,
        isMobileLayout: false,
        widgetPos: 'bottom',
        isEditorFullScreen: false,
        isFullScreen: false,
      })
    ).toContain('--widget-actual-height');

    const galleryBottom = getMiniGalleryBottomStyle({
      isMobile: true,
      isKeyboardOpen: false,
      keyboardOffset: 0,
      isFullScreen: true,
      isEditorFullScreen: false,
      widgetPos: 'bottom',
    });
    expect(galleryBottom).toContain('--browser-bottom-inset');
    expect(galleryBottom).toContain('--widget-actual-height');
  });

  it('keeps scroll stable inside safe corridor in optimal mode', () => {
    const opts = {
      isMobile: false,
      isKeyboardOpen: false,
      widgetPos: 'bottom',
      actualWidgetHeight: 48,
    };
    const visibleH = calculateVisibleEditorHeight(580, opts); // 580 - 80 = 500
    expect(visibleH).toBe(500);

    // Caret at 300 with currentScrollTop 100 -> relative Y = 200 inside [24, 476]
    expect(
      calculateCaretScrollTop(300, 580, opts, {
        currentScrollTop: 100,
        mode: 'optimal',
      })
    ).toBe(100);
  });

  it('scrolls caret tucked under widget just enough to 24px above widget in optimal mode', () => {
    const opts = {
      isMobile: false,
      isKeyboardOpen: false,
      widgetPos: 'bottom',
      actualWidgetHeight: 48,
    };
    // visibleHeight = 500, currentScrollTop = 0, caretY = 540 -> target = 540 - 500 + 24 = 64
    expect(
      calculateCaretScrollTop(540, 580, opts, {
        currentScrollTop: 0,
        mode: 'optimal',
      })
    ).toBe(64);
  });

  it('supports backward-compatible center mode and lower-third mode', () => {
    const opts = {
      isMobile: false,
      isKeyboardOpen: false,
      widgetPos: 'bottom',
      actualWidgetHeight: 48,
    };
    // visibleHeight = 500
    expect(
      calculateCaretScrollTop(600, 580, opts, { mode: 'center' })
    ).toBe(600 - 250);

    expect(
      calculateCaretScrollTop(600, 580, opts, { mode: 'lower-third' })
    ).toBeCloseTo(600 - 500 * 0.67, 5);
  });
});

describe('Undo/Redo in uiOverlayStore and TamedWidget', () => {
  beforeEach(() => {
    localStorage.clear();
    useHistoryStore.getState().clearHistory();
    useModalStore.getState().closeAllModals();
    useUiOverlayStore.setState({
      widgetPos: 'bottom',
      isWidgetVisible: true,
      enabledTools: [...DEFAULT_FLOAT_TOOLS],
    });
  });

  it('places Undo and Redo closer to center in DEFAULT_FLOAT_TOOLS', () => {
    const undoIdx = DEFAULT_FLOAT_TOOLS.indexOf('Undo');
    const redoIdx = DEFAULT_FLOAT_TOOLS.indexOf('Redo');
    expect(undoIdx).toBeGreaterThan(0);
    expect(redoIdx).toBe(undoIdx + 1);
    expect(undoIdx).toBe(DEFAULT_FLOAT_TOOLS.indexOf('Img') - 2);
  });

  it('migrates saved steem_float_config once with centered Undo/Redo and does not re-add them if removed later', () => {
    localStorage.setItem(STORAGE_KEY_FLOAT_CONFIG, JSON.stringify(['B', 'I', 'Img']));
    const migrated = loadInitialEnabledTools();
    expect(migrated).toEqual(['B', 'Undo', 'Redo', 'I', 'Img']);
    expect(localStorage.getItem(STORAGE_KEY_FLOAT_UNDO_MIGRATION)).toBe('1');
    expect(localStorage.getItem(STORAGE_KEY_FLOAT_UNDO_CENTER_MIGRATION)).toBe('1');

    // User manually removes Undo/Redo after migration
    localStorage.setItem(STORAGE_KEY_FLOAT_CONFIG, JSON.stringify(['B', 'I', 'Img']));
    const reloaded = loadInitialEnabledTools();
    expect(reloaded).toEqual(['B', 'I', 'Img']);
  });

  it('repositions v1 left-edge Undo/Redo closer to center once without disturbing custom order', () => {
    localStorage.setItem(STORAGE_KEY_FLOAT_UNDO_MIGRATION, '1');
    localStorage.setItem(STORAGE_KEY_FLOAT_CONFIG, JSON.stringify(['Undo', 'Redo', 'B', 'I', 'sub', 'sup', 'Img', 'Gallery']));
    const migrated = loadInitialEnabledTools();
    expect(migrated).toEqual(['B', 'I', 'sub', 'Undo', 'Redo', 'sup', 'Img', 'Gallery']);
    expect(localStorage.getItem(STORAGE_KEY_FLOAT_UNDO_CENTER_MIGRATION)).toBe('1');

    // User moves Undo/Redo back to left edge manually after v2 migration -> preserved
    localStorage.setItem(STORAGE_KEY_FLOAT_CONFIG, JSON.stringify(['Undo', 'Redo', 'B', 'I', 'Img']));
    expect(loadInitialEnabledTools()).toEqual(['Undo', 'Redo', 'B', 'I', 'Img']);
  });

  it('renders Undo/Redo disabled when history stacks are empty and enables them accordingly', async () => {
    const { createRoot } = await import('react-dom/client');
    const { act } = await import('react');
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    const noop = () => {};
    const emptyRef = { current: null };

    try {
      await act(async () => {
        root.render(
          React.createElement(TamedWidget, {
            fmt: noop,
            fmtLine: noop,
            handleIndent: noop,
            handleLink: noop,
            importTable: noop,
            insertAtCursor: noop,
            performUndo: () => true,
            performRedo: () => true,
            editorPaneRef: emptyRef,
            widgetRef: emptyRef,
            scrollRef: emptyRef,
          })
        );
      });

      const undoBtn = container.querySelector('#editor-tool-Undo') as HTMLButtonElement | null;
      const redoBtn = container.querySelector('#editor-tool-Redo') as HTMLButtonElement | null;
      expect(undoBtn?.disabled).toBe(true);
      expect(undoBtn?.getAttribute('aria-disabled')).toBe('true');
      expect(redoBtn?.disabled).toBe(true);
      expect(redoBtn?.getAttribute('aria-disabled')).toBe('true');

      // Push snapshot so canUndo becomes true while canRedo stays false
      await act(async () => {
        useHistoryStore.getState().pushSnapshot({ content: 'first' }, true);
      });
      expect(undoBtn?.disabled).toBe(false);
      expect(undoBtn?.getAttribute('aria-disabled')).toBe('false');
      expect(redoBtn?.disabled).toBe(true);

      // Undo moves snapshot to future so canRedo becomes true while canUndo becomes false
      await act(async () => {
        useHistoryStore.getState().undo({ content: 'second' });
      });
      expect(undoBtn?.disabled).toBe(true);
      expect(redoBtn?.disabled).toBe(false);
      expect(redoBtn?.getAttribute('aria-disabled')).toBe('false');
    } finally {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    }
  });
});
