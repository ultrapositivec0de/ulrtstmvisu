import { create } from 'zustand';
import {
  inspectImageFilesBatch,
  type ImageFormatInspection,
} from '../services/media/imageFormatGuard';

interface ImageOptimizerState {
  isOpen: boolean;
  inspections: ImageFormatInspection[];
  resolver: ((files: File[] | null) => void) | null;
  openOptimizer: (
    inspections: ImageFormatInspection[],
    resolver: (files: File[] | null) => void
  ) => void;
  finishOptimizer: (files: File[] | null) => void;
}

export const useImageOptimizerStore = create<ImageOptimizerState>((set, get) => ({
  isOpen: false,
  inspections: [],
  resolver: null,

  openOptimizer: (inspections, resolver) => {
    const prevResolver = get().resolver;
    if (prevResolver) {
      prevResolver(null);
    }
    set({
      isOpen: true,
      inspections,
      resolver,
    });
  },

  finishOptimizer: (files) => {
    const activeResolver = get().resolver;
    set({
      isOpen: false,
      inspections: [],
      resolver: null,
    });
    if (activeResolver) {
      activeResolver(files);
    }
  },
}));

export async function resolveUploadImagesOptimization(
  files: File[],
  precomputedInspections?: ImageFormatInspection[]
): Promise<File[] | null> {
  if (!files || files.length === 0) return files;
  const inspections = precomputedInspections || (await inspectImageFilesBatch(files));

  return new Promise<File[] | null>((resolve) => {
    useImageOptimizerStore.getState().openOptimizer(inspections, resolve);
  });
}
