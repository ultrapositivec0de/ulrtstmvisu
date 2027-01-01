/**
 * Multi-source viewport bottom inset detector for Chrome, Waterfox/GeckoView, and PWA.
 * Uses a single off-flow DOM probe to compare lvh/dvh/svh/fixed-bottom/visualViewport
 * without causing layout thrashing.
 */

export type BrowserBottomInsetMode = 'auto' | 'manual';

export const MIN_INSET_NOISE_PX = 2;
export const MAX_AUTO_BROWSER_INSET_PX = 160;
export const MAX_MANUAL_BROWSER_INSET_PX = 120;

export interface ViewportProbeMetrics {
  innerH: number;
  vvHeight: number;
  vvOffsetTop: number;
  lvhPx?: number;
  dvhPx?: number;
  svhPx?: number;
  fixedBottomY?: number;
  supportsDvh?: boolean;
  isKeyboardOpen: boolean;
}

export interface ViewportProbeMeasurement {
  innerH: number;
  vvHeight: number;
  vvOffsetTop: number;
  vvBottomY: number;
  lvhPx: number;
  dvhPx: number;
  svhPx: number;
  fixedBottomY: number;
  supportsDvh: boolean;
  fixedExceedsDvh: boolean;
}

export interface EffectiveBrowserBottomInsetOptions {
  autoInset: number;
  mode: BrowserBottomInsetMode;
  manualInsetPx: number;
  isStandalonePwa: boolean;
  isKeyboardOpen: boolean;
}

interface ProbeElements {
  root: HTMLDivElement;
  lvh: HTMLDivElement;
  dvh: HTMLDivElement;
  svh: HTMLDivElement;
  fixedMarker: HTMLDivElement;
  supportsDvh: boolean;
  supportsLvh: boolean;
  supportsSvh: boolean;
}

let cachedProbe: ProbeElements | null = null;

export function clampManualBrowserBottomInset(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.min(MAX_MANUAL_BROWSER_INSET_PX, Math.max(0, value)));
}

function sanitizeInsetCandidate(delta: number): number {
  if (!Number.isFinite(delta)) return 0;
  if (delta < MIN_INSET_NOISE_PX || delta > MAX_AUTO_BROWSER_INSET_PX) return 0;
  return delta;
}

/**
 * Pure computation of the automatic browser bottom toolbar inset from viewport metrics.
 * Filters sub-2px rounding noise and >160px anomalies (which correspond to keyboards).
 */
export function computeAutoBrowserBottomInset({
  innerH,
  vvHeight,
  vvOffsetTop,
  lvhPx = 0,
  dvhPx = 0,
  fixedBottomY = 0,
  supportsDvh = true,
  isKeyboardOpen,
}: ViewportProbeMetrics): number {
  if (isKeyboardOpen) return 0;

  const vvBottomY = vvHeight + vvOffsetTop;
  const vvDelta = sanitizeInsetCandidate(Math.max(0, innerH - vvBottomY));

  if (!supportsDvh) {
    return Math.round(vvDelta);
  }

  const fixedVsDvh =
    dvhPx > 0 && fixedBottomY > 0
      ? sanitizeInsetCandidate(Math.max(0, fixedBottomY - dvhPx))
      : 0;
  const fixedVsVv =
    fixedBottomY > 0
      ? sanitizeInsetCandidate(Math.max(0, fixedBottomY - vvBottomY))
      : 0;
  const lvhVsDvh =
    lvhPx > 0 && dvhPx > 0
      ? sanitizeInsetCandidate(Math.max(0, lvhPx - dvhPx))
      : 0;

  return Math.round(Math.max(vvDelta, fixedVsDvh, fixedVsVv, lvhVsDvh));
}

/**
 * Resolves the effective browser bottom inset combining auto probe, PWA protection,
 * and optional user manual calibration.
 */
export function resolveEffectiveBrowserBottomInset({
  autoInset,
  mode,
  manualInsetPx,
  isStandalonePwa,
  isKeyboardOpen,
}: EffectiveBrowserBottomInsetOptions): number {
  if (isKeyboardOpen) return 0;

  if (mode === 'manual') {
    return clampManualBrowserBottomInset(manualInsetPx);
  }

  if (isStandalonePwa) {
    return 0;
  }

  return sanitizeInsetCandidate(autoInset) > 0 ? Math.round(autoInset) : 0;
}

function checkCssUnitSupport(value: string): boolean {
  if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') return false;
  try {
    return CSS.supports('height', value);
  } catch {
    return false;
  }
}

function ensureProbeElements(): ProbeElements | null {
  if (typeof document === 'undefined' || !document.body) return null;

  if (cachedProbe && document.body.contains(cachedProbe.root)) {
    return cachedProbe;
  }

  const supportsDvh = checkCssUnitSupport('100dvh');
  const supportsLvh = checkCssUnitSupport('100lvh');
  const supportsSvh = checkCssUnitSupport('100svh');

  const root = document.createElement('div');
  root.setAttribute('aria-hidden', 'true');
  root.dataset.viewportProbe = 'true';
  root.style.position = 'fixed';
  root.style.top = '0';
  root.style.left = '0';
  root.style.width = '0';
  root.style.height = '0';
  root.style.overflow = 'hidden';
  root.style.visibility = 'hidden';
  root.style.pointerEvents = 'none';
  root.style.zIndex = '-1';

  const makeUnitEl = (heightValue: string) => {
    const el = document.createElement('div');
    el.style.position = 'fixed';
    el.style.top = '0';
    el.style.left = '0';
    el.style.width = '0';
    el.style.height = heightValue;
    el.style.pointerEvents = 'none';
    el.style.visibility = 'hidden';
    return el;
  };

  const lvh = makeUnitEl(supportsLvh ? '100lvh' : '0px');
  const dvh = makeUnitEl(supportsDvh ? '100dvh' : '0px');
  const svh = makeUnitEl(supportsSvh ? '100svh' : '0px');

  const fixedMarker = document.createElement('div');
  fixedMarker.style.position = 'fixed';
  fixedMarker.style.bottom = '0';
  fixedMarker.style.left = '0';
  fixedMarker.style.width = '0';
  fixedMarker.style.height = '0';
  fixedMarker.style.pointerEvents = 'none';
  fixedMarker.style.visibility = 'hidden';

  root.appendChild(lvh);
  root.appendChild(dvh);
  root.appendChild(svh);
  root.appendChild(fixedMarker);
  document.body.appendChild(root);

  cachedProbe = {
    root,
    lvh,
    dvh,
    svh,
    fixedMarker,
    supportsDvh,
    supportsLvh,
    supportsSvh,
  };

  return cachedProbe;
}

/**
 * Measures live viewport geometry using the off-flow DOM probe.
 */
export function measureViewportProbe(): ViewportProbeMeasurement {
  if (typeof window === 'undefined') {
    return {
      innerH: 768,
      vvHeight: 768,
      vvOffsetTop: 0,
      vvBottomY: 768,
      lvhPx: 0,
      dvhPx: 0,
      svhPx: 0,
      fixedBottomY: 0,
      supportsDvh: false,
      fixedExceedsDvh: false,
    };
  }

  const innerH = window.innerHeight;
  const vv = window.visualViewport;
  const vvHeight = vv ? vv.height : innerH;
  const vvOffsetTop = vv ? vv.offsetTop : 0;
  const vvBottomY = vvHeight + vvOffsetTop;

  const probe = ensureProbeElements();
  if (!probe) {
    return {
      innerH,
      vvHeight,
      vvOffsetTop,
      vvBottomY,
      lvhPx: 0,
      dvhPx: 0,
      svhPx: 0,
      fixedBottomY: 0,
      supportsDvh: false,
      fixedExceedsDvh: false,
    };
  }

  const lvhPx = probe.supportsLvh ? probe.lvh.getBoundingClientRect().height : 0;
  const dvhPx = probe.supportsDvh ? probe.dvh.getBoundingClientRect().height : 0;
  const svhPx = probe.supportsSvh ? probe.svh.getBoundingClientRect().height : 0;
  const fixedBottomY = probe.fixedMarker.getBoundingClientRect().bottom;
  const fixedExceedsDvh =
    probe.supportsDvh && dvhPx > 0 && fixedBottomY - dvhPx >= MIN_INSET_NOISE_PX;

  return {
    innerH,
    vvHeight,
    vvOffsetTop,
    vvBottomY,
    lvhPx,
    dvhPx,
    svhPx,
    fixedBottomY,
    supportsDvh: probe.supportsDvh,
    fixedExceedsDvh,
  };
}

/**
 * Cleans up the singleton probe node (useful in tests or teardown).
 */
export function disposeViewportProbe(): void {
  if (cachedProbe?.root?.parentNode) {
    cachedProbe.root.parentNode.removeChild(cachedProbe.root);
  }
  cachedProbe = null;
}
