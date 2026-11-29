import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AccessibilityState {
  lineHeight: number;
  letterSpacing: number;
  wordSpacing: number;
  columnMeasure: number;
  softenPeakContrast: boolean;
  readingRulerEnabled: boolean;
  readingRulerHeight: number;
  setLineHeight: (value: number) => void;
  setLetterSpacing: (value: number) => void;
  setWordSpacing: (value: number) => void;
  setColumnMeasure: (value: number) => void;
  setSoftenPeakContrast: (value: boolean) => void;
  setReadingRulerEnabled: (value: boolean) => void;
  setReadingRulerHeight: (value: number) => void;
  resetReadability: () => void;
}

const DEFAULT_READABILITY = {
  lineHeight: 1.6,
  letterSpacing: 0,
  wordSpacing: 0,
  columnMeasure: 72,
  softenPeakContrast: false,
  readingRulerEnabled: false,
  readingRulerHeight: 44,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export const useAccessibilityStore = create<AccessibilityState>()(
  persist(
    (set) => ({
      ...DEFAULT_READABILITY,
      setLineHeight: (value) =>
        set({ lineHeight: Number(clamp(value, 1.4, 2.1).toFixed(2)) }),
      setLetterSpacing: (value) =>
        set({ letterSpacing: Number(clamp(value, 0, 0.12).toFixed(3)) }),
      setWordSpacing: (value) =>
        set({ wordSpacing: Number(clamp(value, 0, 0.25).toFixed(2)) }),
      setColumnMeasure: (value) =>
        set({ columnMeasure: Math.round(clamp(value, 55, 90)) }),
      setSoftenPeakContrast: (value) => set({ softenPeakContrast: value }),
      setReadingRulerEnabled: (value) => set({ readingRulerEnabled: value }),
      setReadingRulerHeight: (value) =>
        set({ readingRulerHeight: Math.round(clamp(value, 28, 72)) }),
      resetReadability: () => set({ ...DEFAULT_READABILITY }),
    }),
    {
      name: 'steem_accessibility_v1',
    },
  ),
);
