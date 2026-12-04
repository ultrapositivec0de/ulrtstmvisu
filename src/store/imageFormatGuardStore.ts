import { create } from 'zustand';
import {
  inspectImageFilesBatch,
  type ImageFormatInspection,
} from '../services/media/imageFormatGuard';

interface ImageFormatGuardState {
  isOpen: boolean;
  inspections: ImageFormatInspection[];
  resolver: ((files: File[] | null) => void) | null;
  openGuard: (
    inspections: ImageFormatInspection[],
    resolver: (files: File[] | null) => void
  ) => void;
  finishGuard: (files: File[] | null) => void;
}

export const useImageFormatGuardStore = create<ImageFormatGuardState>((set, get) => ({
  isOpen: false,
  inspections: [],
  resolver: null,

  openGuard: (inspections, resolver) => {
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

  finishGuard: (files) => {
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

/**
 * Inspects image files before uploading to steemitimages.com.
 * If all files match server-accepted extensions/MIME types, returns immediately without modal.
 * Otherwise opens ImageFormatGuardModal so the user can convert unsupported/mismatched files
 * individually or in batch (optionally compressing the entire batch together).
 */
export async function resolveUploadImagesFormat(files: File[]): Promise<File[] | null> {
  if (!files || files.length === 0) return files;
  const inspections = await inspectImageFilesBatch(files);
  const hasAnyIssue = inspections.some((item) => item.status !== 'ok');

  if (!hasAnyIssue) {
    return files;
  }

  return new Promise<File[] | null>((resolve) => {
    useImageFormatGuardStore.getState().openGuard(inspections, resolve);
  });
}
