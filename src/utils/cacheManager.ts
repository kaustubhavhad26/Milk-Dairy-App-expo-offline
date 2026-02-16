import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * CacheManager: Handles local data persistence and caching
 * Allows showing stale data while syncing with backend
 */

const CACHE_PREFIX = "CACHE_";
const CACHE_TIMESTAMP_PREFIX = "CACHE_TS_";
const CACHE_EXPIRY_HOURS = 24 * 30; // Cache validity

export type CacheEntry<T> = {
  data: T;
  timestamp: number;
  isStale: boolean;
};

/**
 * Save data to local cache
 */
export async function saveToCache<T>(key: string, data: T): Promise<void> {
  try {
    const cacheKey = `${CACHE_PREFIX}${key}`;
    const timestampKey = `${CACHE_TIMESTAMP_PREFIX}${key}`;

    await AsyncStorage.multiSet([
      [cacheKey, JSON.stringify(data)],
      [timestampKey, Date.now().toString()],
    ]);
  } catch (error) {
    console.warn("Cache save error:", key, error);
  }
}

/**
 * Get cached data with freshness info
 */
export async function getFromCache<T>(
  key: string,
): Promise<CacheEntry<T> | null> {
  try {
    const cacheKey = `${CACHE_PREFIX}${key}`;
    const timestampKey = `${CACHE_TIMESTAMP_PREFIX}${key}`;

    const result = await AsyncStorage.multiGet([cacheKey, timestampKey]);

    const cachedData = result[0]?.[1];
    const timestamp = result[1]?.[1];

    if (!cachedData) {
      return null;
    }

    const data = JSON.parse(cachedData);
    const cacheTime = timestamp ? parseInt(timestamp, 10) : Date.now();
    const ageMinutes = (Date.now() - cacheTime) / (1000 * 60);
    const isStale = ageMinutes > CACHE_EXPIRY_HOURS * 60;

    console.log(`Cache read for key "${key}":`, {
      hasData: !!data,
      dataLength: Array.isArray(data) ? data.length : typeof data,
      isStale,
      ageMinutes: Math.round(ageMinutes),
    });

    return {
      data,
      timestamp: cacheTime,
      isStale,
    };
  } catch (error) {
    console.warn("Cache read error:", key, error);
    return null;
  }
}

/**
 * Clear specific cache entry
 */
export async function clearCache(key: string): Promise<void> {
  try {
    const cacheKey = `${CACHE_PREFIX}${key}`;
    const timestampKey = `${CACHE_TIMESTAMP_PREFIX}${key}`;
    await AsyncStorage.multiRemove([cacheKey, timestampKey]);
  } catch (error) {
    console.warn("Cache clear error:", key, error);
  }
}

/**
 * Clear all cache
 */
export async function clearAllCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const cacheKeys = keys.filter(
      (k) =>
        k.startsWith(CACHE_PREFIX) ||
        k.startsWith(CACHE_TIMESTAMP_PREFIX) ||
        k.startsWith("ingredients_") ||
        k.startsWith("animals_") ||
        k.startsWith("milk_") ||
        k.startsWith("ration_"),
    );
    if (cacheKeys.length > 0) {
      await AsyncStorage.multiRemove(cacheKeys);
    }
  } catch (error) {
    console.warn("Clear all cache error:", error);
  }
}

/**
 * Update cache with merged data (useful for partial updates)
 */
export async function updateCachePartial<T extends Record<string, any>>(
  key: string,
  updates: Partial<T>,
): Promise<void> {
  try {
    const cached = await getFromCache<T>(key);
    if (!cached) return;

    const updated = { ...cached.data, ...updates };
    await saveToCache(key, updated);
  } catch (error) {
    console.warn("Cache partial update error:", key, error);
  }
}
/**
 * Remove cache entries older than 30 days (rolling window)
 */
export async function cleanOldCacheEntries(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const now = Date.now();
    const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

    // Only check timestamp keys
    const timestampKeys = keys.filter((k) =>
      k.startsWith(CACHE_TIMESTAMP_PREFIX),
    );

    for (const tsKey of timestampKeys) {
      const value = await AsyncStorage.getItem(tsKey);
      if (!value) continue;
      const cacheTime = parseInt(value);
      if (now - cacheTime > THIRTY_DAYS_MS) {
        // Remove both the data and timestamp
        const dataKey = tsKey.replace(CACHE_TIMESTAMP_PREFIX, CACHE_PREFIX);
        await AsyncStorage.multiRemove([dataKey, tsKey]);
      }
    }
  } catch (error) {
    console.warn("Error cleaning old cache entries:", error);
  }
}
