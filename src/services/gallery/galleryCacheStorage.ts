export const STORAGE_KEY_GALLERY_SEARCH_CACHE = 'steem_gallery_cache_results';
export const STORAGE_KEY_SOURCE_LINKS = 'steem_editor_source_links';
export const STORAGE_KEY_UPLOADED_IMAGES = 'steem_uploaded_images_v2';

export function readGallerySearchCache(): any[] {
  if (typeof localStorage === 'undefined') return [];
  const cached = localStorage.getItem(STORAGE_KEY_GALLERY_SEARCH_CACHE);
  if (!cached) return [];
  try {
    const parsed = JSON.parse(cached);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    return parsed.filter((p) => {
      const key = String(p?.id || '') + String(p?.source || '');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  } catch {
    return [];
  }
}

export function saveGallerySearchCache(results: any[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    if (results.length === 0) {
      localStorage.removeItem(STORAGE_KEY_GALLERY_SEARCH_CACHE);
    } else {
      localStorage.setItem(STORAGE_KEY_GALLERY_SEARCH_CACHE, JSON.stringify(results.slice(0, 50)));
    }
  } catch {
    // ignore quota errors
  }
}

export function clearGallerySearchCache(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY_GALLERY_SEARCH_CACHE);
  } catch {
    // ignore
  }
}

export function readEditorSourceLinks(): string | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    return localStorage.getItem(STORAGE_KEY_SOURCE_LINKS);
  } catch {
    return null;
  }
}

export function saveEditorSourceLinks(sourceInput: string): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_SOURCE_LINKS, sourceInput);
  } catch (e) {
    console.error('Failed to save source links', e);
  }
}

export function readUploadedImages(): string | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    return localStorage.getItem(STORAGE_KEY_UPLOADED_IMAGES);
  } catch {
    return null;
  }
}

export function saveUploadedImages(images: unknown[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_UPLOADED_IMAGES, JSON.stringify(images));
  } catch (e) {
    console.error('Failed to save images', e);
  }
}

export function clearEditorGalleryLinksStorage(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY_UPLOADED_IMAGES);
    localStorage.removeItem(STORAGE_KEY_SOURCE_LINKS);
  } catch {
    // ignore
  }
}
