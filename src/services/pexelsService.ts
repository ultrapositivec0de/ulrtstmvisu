import { fetchWithTimeout } from '../utils/fetchWithTimeout';

export interface PexelsPhoto {
  id: number;
  width: number;
  height: number;
  url: string;
  photographer: string;
  photographer_url: string;
  src: {
    original: string;
    large2x: string;
    large: string;
    medium: string;
    small: string;
    portrait: string;
    landscape: string;
    tiny: string;
  };
  alt: string;
  selected?: boolean;
}

export class PexelsService {
  private static BASE_URL = 'https://api.pexels.com/v1';

  static async searchPhotos(
    query: string,
    apiKey: string,
    page: number = 1,
    perPage: number = 20,
    signal?: AbortSignal,
  ): Promise<PexelsPhoto[]> {
    const url = `${this.BASE_URL}/search?query=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}`;
    try {
      const response = await fetchWithTimeout(
        url,
        {
          headers: {
            Authorization: apiKey,
          },
          signal,
        },
        15000,
      );

      if (!response.ok) {
        throw new Error(`HTTP Error ${response.status}`);
      }

      const data = await response.json();
      return data.photos;
    } catch (err: any) {
      console.error('Pexels Search Error:', err);
      throw err;
    }
  }

  static async getCuratedPhotos(
    apiKey: string,
    perPage: number = 20,
    signal?: AbortSignal,
  ): Promise<PexelsPhoto[]> {
    const response = await fetchWithTimeout(
      `${this.BASE_URL}/curated?per_page=${perPage}`,
      {
        headers: {
          Authorization: apiKey,
        },
        signal,
      },
      15000,
    );

    if (!response.ok) {
      throw new Error('Pexels API Error');
    }

    const data = await response.json();
    return data.photos;
  }
}
