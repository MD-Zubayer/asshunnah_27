import { API_ENDPOINTS } from '../constants/api';
import cacheService, { CacheKeys } from './cacheService';

const TTL_MINUTES = 24 * 60;

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

export async function getHadithRecitations({ featured = false, query = '', mediaType = '' } = {}) {
  const cache = await cacheService.getCache(CacheKeys.HADITH_RECITATIONS);
  const params = new URLSearchParams();
  if (featured) params.set('featured', '1');
  if (query.trim()) params.set('q', query.trim());
  if (mediaType) params.set('media_type', mediaType);
  const url = `${API_ENDPOINTS.HADITH_RECITATIONS}${params.toString() ? `?${params}` : ''}`;

  try {
    const data = await fetchJson(url);
    if (Array.isArray(data)) {
      await cacheService.setCache(CacheKeys.HADITH_RECITATIONS, data, TTL_MINUTES);
      return data;
    }
  } catch (error) {
    console.log('[HadithRecitation] API fetch failed:', error.message);
  }

  return cache.exists && Array.isArray(cache.data) ? cache.data : [];
}

export default { getHadithRecitations };
