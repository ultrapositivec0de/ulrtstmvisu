import React from 'react';

export type CaretAnchorMode = 'optimal' | 'lower-third' | 'center' | 'custom';

export const DEFAULT_EDITOR_WIDGET_GAP_PX = 16;
export const DEFAULT_CARET_COMFORT_MARGIN_PX = 24;

export interface EditorBottomReservedOptions {
  isMobile: boolean;
  isKeyboardOpen: boolean;
  keyboardOffset?: number;
  widgetPos?: string;
  toolbarIconSize?: number;
  actualWidgetHeight?: number;
  widgetGapPx?: number;
  browserBottomInset?: number;
  showMobileBottomBar?: boolean;
  isFullscreen?: boolean;
}

export interface CaretScrollOptions {
  currentScrollTop?: number;
  mode?: CaretAnchorMode;
  anchorPercent?: number;
  comfortMarginPx?: number;
}

/**
 * Calculates reserved bottom space in the editor to prevent toolbar/keyboard overlap.
 * Mirrors the unified --editor-bottom-clearance CSS formula across desktop, mobile, and fullscreen.
 */
export function calculateEditorBottomReserved({
  isMobile,
  isKeyboardOpen,
  keyboardOffset = 0,
  widgetPos = 'bottom',
  toolbarIconSize = 18,
  actualWidgetHeight,
  widgetGapPx = DEFAULT_EDITOR_WIDGET_GAP_PX,
  browserBottomInset = 0,
  showMobileBottomBar = false,
  isFullscreen = false,
}: EditorBottomReservedOptions): number {
  const widgetHeight =
    typeof actualWidgetHeight === 'number' && actualWidgetHeight > 0
      ? actualWidgetHeight
      : toolbarIconSize + 30; // mirrors toolbar button height (icon + padding)

  if (widgetPos === 'hidden') {
    return (isKeyboardOpen ? keyboardOffset : 0) + widgetGapPx;
  }

  if (widgetPos === 'floating') {
    return (isKeyboardOpen ? keyboardOffset : 0) + widgetGapPx + 8;
  }

  // Virtual keyboard open: widget sits 8px above keyboard edge
  if (isKeyboardOpen || keyboardOffset > 0) {
    return keyboardOffset + 8 + widgetHeight + widgetGapPx;
  }

  // Mobile layout: EditorPane already sits above MobileBottomBar when visible via --app-content-bottom-padding
  if (isMobile) {
    if (isFullscreen) {
      return browserBottomInset + 8 + widgetHeight + widgetGapPx;
    }
    return (showMobileBottomBar ? 8 : browserBottomInset + 8) + widgetHeight + widgetGapPx;
  }

  // Desktop fullscreen: 32px footer + 12px gap + widget + clearance gap
  if (isFullscreen) {
    return 32 + 12 + widgetHeight + widgetGapPx;
  }

  // Desktop normal: bottom-4 (16px) + actual widget height + gap
  return 16 + widgetHeight + widgetGapPx;
}

/**
 * Calculates visible height of editor area considering bottom reserved space
 */
export function calculateVisibleEditorHeight(
  containerHeight: number,
  options: EditorBottomReservedOptions
): number {
  const bottomReserved = calculateEditorBottomReserved(options);
  return Math.max(100, containerHeight - bottomReserved);
}

/**
 * Calculates target scrollTop to position caret cleanly above widget/keyboard.
 * Default mode ('optimal') avoids unnecessary scrolling when caret is already visible.
 */
export function calculateCaretScrollTop(
  caretY: number,
  containerHeight: number,
  options: EditorBottomReservedOptions,
  caretOptions: CaretScrollOptions = {}
): number {
  const visibleHeight = calculateVisibleEditorHeight(containerHeight, options);
  const {
    currentScrollTop,
    mode = 'optimal',
    anchorPercent = 67,
    comfortMarginPx = DEFAULT_CARET_COMFORT_MARGIN_PX,
  } = caretOptions;

  if (mode === 'center') {
    return Math.max(0, caretY - visibleHeight / 2);
  }

  if (mode === 'lower-third') {
    return Math.max(0, caretY - visibleHeight * 0.67);
  }

  if (mode === 'custom') {
    const clampedPct = Math.min(85, Math.max(10, Number.isFinite(anchorPercent) ? anchorPercent : 67));
    return Math.max(0, caretY - visibleHeight * (clampedPct / 100));
  }

  // 'optimal' mode: keep scroll stable when caret is already inside the safe visible corridor
  const safeMargin = Math.min(comfortMarginPx, Math.floor(visibleHeight * 0.25));
  if (typeof currentScrollTop === 'number' && Number.isFinite(currentScrollTop)) {
    const minVisibleY = currentScrollTop + safeMargin;
    const maxVisibleY = currentScrollTop + visibleHeight - safeMargin;
    if (caretY >= minVisibleY && caretY <= maxVisibleY) {
      return Math.max(0, currentScrollTop);
    }
    if (caretY < minVisibleY) {
      return Math.max(0, caretY - safeMargin);
    }
    return Math.max(0, caretY - visibleHeight + safeMargin);
  }

  // No currentScrollTop (e.g., mode switch): place comfortably near lower-third without giant empty gap
  return Math.max(0, caretY - visibleHeight * 0.72);
}

let mirrorDiv: HTMLDivElement | null = null;
let lastMirrorKey = '';
let lastCachedLineHeight = 24;

/**
 * Calculates exact vertical position (in pixels) of the caret inside a textarea,
 * accounting for word wrapping, fonts, and line heights without causing layout thrashing.
 */
export function getExactCaretYInTextarea(ta: HTMLTextAreaElement, pos?: number): number {
  if (typeof document === 'undefined' || !ta) return 0;

  const caretPos = typeof pos === 'number' ? pos : ta.selectionStart;

  if (!mirrorDiv) {
    mirrorDiv = document.createElement('div');
    mirrorDiv.setAttribute('aria-hidden', 'true');
    mirrorDiv.style.position = 'fixed';
    mirrorDiv.style.visibility = 'hidden';
    mirrorDiv.style.top = '-9999px';
    mirrorDiv.style.left = '-9999px';
    mirrorDiv.style.pointerEvents = 'none';
    mirrorDiv.style.whiteSpace = 'pre-wrap';
    mirrorDiv.style.wordWrap = 'break-word';
    mirrorDiv.style.overflowWrap = 'break-word';
    document.body.appendChild(mirrorDiv);
    lastMirrorKey = '';
  }

  const style = window.getComputedStyle(ta);
  const widthStr = `${ta.clientWidth}px`;
  const mirrorKey = `${widthStr}|${style.font}|${style.fontSize}|${style.lineHeight}|${style.letterSpacing}|${style.paddingTop}|${style.paddingLeft}|${style.paddingRight}|${style.border}|${style.boxSizing}`;

  if (mirrorKey !== lastMirrorKey) {
    mirrorDiv.style.font = style.font;
    mirrorDiv.style.fontFamily = style.fontFamily;
    mirrorDiv.style.fontSize = style.fontSize;
    mirrorDiv.style.fontWeight = style.fontWeight;
    mirrorDiv.style.lineHeight = style.lineHeight;
    mirrorDiv.style.letterSpacing = style.letterSpacing;
    mirrorDiv.style.paddingTop = style.paddingTop;
    mirrorDiv.style.paddingLeft = style.paddingLeft;
    mirrorDiv.style.paddingRight = style.paddingRight;
    mirrorDiv.style.border = style.border;
    mirrorDiv.style.boxSizing = style.boxSizing;
    mirrorDiv.style.width = widthStr;
    lastCachedLineHeight = parseFloat(style.lineHeight) || 24;
    lastMirrorKey = mirrorKey;
  }

  mirrorDiv.textContent = ta.value.substring(0, caretPos);

  const span = document.createElement('span');
  span.textContent = '\u200B';
  mirrorDiv.appendChild(span);

  const caretY = span.offsetTop + lastCachedLineHeight;
  return caretY;
}

export interface FloatingWidgetStyleOptions {
  widgetPos: string;
  isMobile: boolean;
  floatingPos: { x: number; y: number } | null;
  editorPaneEl: HTMLElement | null;
  widgetEl: HTMLElement | null;
  toolbarIconSize: number;
  offsetTop: number;
  viewportHeight: number;
  isKeyboardOpen: boolean;
  isFullScreen: boolean;
  isEditorFullScreen: boolean;
}

/**
 * Computes dynamic styles for floating / docked toolbar widget across all screen sizes
 */
export function getFloatingWidgetStyles({
  widgetPos,
  isMobile,
  floatingPos,
  editorPaneEl,
  widgetEl,
  toolbarIconSize,
  offsetTop,
  viewportHeight,
  isKeyboardOpen,
  isFullScreen,
  isEditorFullScreen,
}: FloatingWidgetStyleOptions): React.CSSProperties {
  const style: React.CSSProperties = {
    opacity: 1.0,
  };

  const actualWidgetHeight = widgetEl?.offsetHeight || (toolbarIconSize + 28);
  const visualBottom = offsetTop + viewportHeight;

  // 1. Virtual Keyboard Open: Position directly above keyboard top edge on ANY device
  if (isKeyboardOpen) {
    style.position = 'fixed';
    style.left = '0.5rem';
    style.right = '0.5rem';
    style.margin = '0 auto';
    style.zIndex = 150;
    style.transition = 'top 0.15s cubic-bezier(0.2, 0, 0.2, 1)';
    const targetTop = Math.max(offsetTop + 8, visualBottom - actualWidgetHeight - 8);
    style.top = `${targetTop}px`;
    style.bottom = 'auto';
    return style;
  }

  // 2. Desktop Floating Mode
  if (widgetPos === 'floating' && !isMobile && floatingPos && editorPaneEl) {
    const rect = editorPaneEl.getBoundingClientRect();
    style.position = 'fixed';
    const widgetWidth = 400; // Width estimation for tools + navigation + settings + paddings (~420px)
    const leftBound = rect.left + 10;
    const rightBound = rect.right - widgetWidth - 10;
    style.left = Math.min(rightBound, Math.max(leftBound, floatingPos.x));
    style.top = floatingPos.y < 150 ? floatingPos.y + 40 : floatingPos.y - 80;
    return style;
  }

  // 3. Mobile Docked Layout (docked above bottom navigation bar or screen bottom)
  if (isMobile) {
    style.position = 'fixed';
    style.left = '0.5rem';
    style.right = '0.5rem';
    style.margin = '0 auto';
    style.zIndex = 150;
    style.top = 'auto';
    // When in fullscreen, sit just above safe-area + browser bottom inset + 8px gap
    // Otherwise use auto-calculated global variable that accounts for active bottom bar / stats footer
    style.bottom = (isEditorFullScreen || isFullScreen)
      ? 'calc(env(safe-area-inset-bottom, 0px) + var(--browser-bottom-inset, 0px) + 0.5rem)'
      : 'var(--app-floating-widget-bottom, calc(var(--active-footer-height, 2rem) + env(safe-area-inset-bottom, 0px) + var(--browser-bottom-inset, 0px) + 0.5rem))';
    return style;
  }

  // 4. Desktop Docked Layout
  if (isEditorFullScreen || isFullScreen) {
    // Sit cleanly above the 2rem DesktopStatsFooter in fullscreen mode
    style.bottom = 'calc(2rem + env(safe-area-inset-bottom, 0px) + var(--browser-bottom-inset, 0px) + 0.75rem)';
  }
  return style;
}

export interface MiniGalleryBottomOptions {
  isMobile: boolean;
  isKeyboardOpen: boolean;
  keyboardOffset: number;
  isFullScreen: boolean;
  isEditorFullScreen: boolean;
  widgetPos: string;
}

/**
 * Calculates bottom style for Mini Gallery strip across all screen sizes
 */
export function getMiniGalleryBottomStyle({
  isMobile,
  isKeyboardOpen,
  keyboardOffset,
  isFullScreen,
  isEditorFullScreen,
  widgetPos,
}: MiniGalleryBottomOptions): string | undefined {
  if (isKeyboardOpen && keyboardOffset > 0) {
    return `calc(${keyboardOffset}px + var(--widget-actual-height, 3rem) + 0.75rem)`;
  }
  if (isMobile) {
    if (isEditorFullScreen || isFullScreen) {
      return 'calc(env(safe-area-inset-bottom, 0px) + var(--browser-bottom-inset, 0px) + var(--widget-actual-height, 3rem) + 0.85rem)';
    }
    return 'calc(var(--app-floating-widget-bottom, 0px) + var(--widget-actual-height, 3rem) + 0.5rem)';
  }
  if (isEditorFullScreen || isFullScreen) {
    return widgetPos === 'bottom'
      ? 'calc(2rem + env(safe-area-inset-bottom, 0px) + var(--browser-bottom-inset, 0px) + var(--widget-actual-height, 3rem) + 1.25rem)'
      : 'calc(2.5rem + env(safe-area-inset-bottom, 0px) + var(--browser-bottom-inset, 0px))';
  }
  return widgetPos === 'bottom'
    ? 'calc(1rem + var(--widget-actual-height, 3rem) + 0.5rem)'
    : undefined;
}
