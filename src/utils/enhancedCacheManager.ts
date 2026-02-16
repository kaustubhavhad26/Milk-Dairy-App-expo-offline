import AsyncStorage from "@react-native-async-storage/async-storage";
import { perfMonitor } from "./performanceMonitor";

/**
 * Enhanced CacheManager: 30-day rolling cache with duplicate prevention
 * and advanced data merging capabilities
 */

const CACHE_PREFIX = "CACHE_";
const CACHE_TIMESTAMP_PREFIX = "CACHE_TS_";
const CACHE_METADATA_PREFIX = "CACHE_META_";
const CACHE_DAYS = 30;
const CACHE_TTL = CACHE_DAYS * 24 * 60 * 60 * 1000; // 30 days in milliseconds

export type CacheEntry<T> = {
  data: T;
  timestamp: number;
  isStale: boolean;
  source: 'cache' | 'server';
  lastUpdated: number;
};

export type CacheMetadata = {
  version: string;
  dataType: 'list' | 'single';
  keyField?: string; // field to use for duplicate detection (e.g., 'id', 'animalNumber')
  lastSync: number;
  recordCount: number;
};

/**
 * Save data to cache with metadata and timestamp
 */
export async function saveToEnhancedCache<T>(
  key: string, 
  data: T, 
  metadata?: Partial<CacheMetadata>
): Promise<void> {
  try {
    const cacheKey = `${CACHE_PREFIX}${key}`;
    const timestampKey = `${CACHE_TIMESTAMP_PREFIX}${key}`;
    const metaKey = `${CACHE_METADATA_PREFIX}${key}`;
    
    const now = Date.now();
    const defaultMeta: CacheMetadata = {
      version: '1.0',
      dataType: Array.isArray(data) ? 'list' : 'single',
      keyField: 'id',
      lastSync: now,
      recordCount: Array.isArray(data) ? data.length : 1,
      ...metadata
    };

    await AsyncStorage.multiSet([
      [cacheKey, JSON.stringify(data)],
      [timestampKey, now.toString()],
      [metaKey, JSON.stringify(defaultMeta)]
    ]);

    console.log(`💾 Cache saved: ${key} (${defaultMeta.recordCount} records)`);
  } catch (error) {
    console.warn("Enhanced cache save error:", key, error);
  }
}

/**
 * Get cached data with enhanced metadata - Optimized for speed
 */
export async function getFromEnhancedCache<T>(
  key: string
): Promise<CacheEntry<T> | null> {
  return perfMonitor.measure(`cache-read-${key}`, async () => {
    try {
      const cacheKey = `${CACHE_PREFIX}${key}`;
      const timestampKey = `${CACHE_TIMESTAMP_PREFIX}${key}`;
      
      const [cachedData, timestamp] = await AsyncStorage.multiGet([cacheKey, timestampKey]);
      
      const dataString = cachedData[1];
      const timestampString = timestamp[1];

      if (!dataString) {
        return null;
      }

      const data = JSON.parse(dataString);
      const cacheTime = timestampString ? parseInt(timestampString, 10) : Date.now();
      
      const ageMs = Date.now() - cacheTime;
      const isStale = ageMs > CACHE_TTL;

      // Simplified logging for performance
      const recordCount = Array.isArray(data) ? data.length : 1;
      console.log(`📖 Cache read: ${key} (${recordCount} records, ${Math.round(ageMs / (1000 * 60))} min old)`);

      return {
        data,
        timestamp: cacheTime,
        isStale,
        source: 'cache',
        lastUpdated: cacheTime
      };
    } catch (error) {
      console.warn("Enhanced cache read error:", key, error);
      return null;
    }
  });
}


/**
 * Merge server data with cached data, removing duplicates
 */
export async function mergeWithCache<T extends Record<string, any>>(
  key: string,
  serverData: T[],
  keyField: string = 'id'
): Promise<T[]> {
  try {
    const cached = await getFromEnhancedCache<T[]>(key);
    
    if (!cached?.data || !Array.isArray(cached.data)) {
      return serverData;
    }

    const cachedData = cached.data;
    const now = Date.now();
    
    // Create a map of server data for O(1) lookups
    const serverMap = new Map(serverData.map(item => [item[keyField], item]));
    
    // Filter cached data to only include items not in server data and within 30 days
    const validCachedData = cachedData.filter(item => {
      const itemAge = now - (item._cacheTimestamp || cached.timestamp);
      const isWithin30Days = itemAge <= CACHE_TTL;
      const notInServer = !serverMap.has(item[keyField]);
      
      return isWithin30Days && notInServer && !item._isPending;
    });

    // Combine server data (priority) with valid cached data
    const mergedData = [...serverData, ...validCachedData];
    
    // Sort by timestamp (newest first) or by keyField
    mergedData.sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });

    console.log(`🔄 Merged data: ${serverData.length} server + ${validCachedData.length} cached = ${mergedData.length} total`);
    
    // Save merged data back to cache with metadata
    await saveToEnhancedCache(key, mergedData, {
      dataType: 'list',
      keyField,
      recordCount: mergedData.length
    });

    return mergedData;
  } catch (error) {
    console.warn("Merge with cache error:", key, error);
    return serverData;
  }
}

/**
 * Add single item to cache list (for optimistic updates)
 */
export async function addToCache<T extends Record<string, any>>(
  key: string,
  newItem: T,
  keyField: string = 'id',
  markAsPending: boolean = false
): Promise<void> {
  try {
    const cached = await getFromEnhancedCache<T[]>(key);
    let existingData: T[] = [];

    if (cached?.data && Array.isArray(cached.data)) {
      existingData = cached.data;
    }

    // Mark item with cache timestamp and pending status if needed
    const itemToAdd = {
      ...newItem,
      _cacheTimestamp: Date.now(),
      ...(markAsPending && { _isPending: true })
    };

    // Check if item already exists
    const existingIndex = existingData.findIndex(item => 
      item[keyField] === newItem[keyField]
    );

    let updatedData: T[];
    if (existingIndex >= 0) {
      // Update existing item
      updatedData = [...existingData];
      updatedData[existingIndex] = itemToAdd;
    } else {
      // Add new item at the beginning
      updatedData = [itemToAdd, ...existingData];
    }

    await saveToEnhancedCache(key, updatedData, {
      dataType: 'list',
      keyField,
      recordCount: updatedData.length
    });

    console.log(`➕ Added to cache: ${key} (${updatedData.length} total records)`);
  } catch (error) {
    console.warn("Add to cache error:", key, error);
  }
}

/**
 * Clean old cache entries (30-day rolling window)
 * Delete only entries older than 30 days, keep the rest
 */
export async function cleanOldCacheEntries(): Promise<{deleted: number, kept: number}> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const now = Date.now();
    let deleted = 0, kept = 0;

    // Get all timestamp keys
    const timestampKeys = keys.filter(k => k.startsWith(CACHE_TIMESTAMP_PREFIX));

    for (const tsKey of timestampKeys) {
      const value = await AsyncStorage.getItem(tsKey);
      if (!value) continue;

      const cacheTime = parseInt(value, 10);
      const age = now - cacheTime;

      if (age > CACHE_TTL) {
        // Remove data, timestamp, and metadata
        const dataKey = tsKey.replace(CACHE_TIMESTAMP_PREFIX, CACHE_PREFIX);
        const metaKey = tsKey.replace(CACHE_TIMESTAMP_PREFIX, CACHE_METADATA_PREFIX);
        await AsyncStorage.multiRemove([dataKey, tsKey, metaKey]);
        deleted++;
      } else {
        kept++;
      }
    }

    console.log(`🧹 Cache cleanup: ${deleted} deleted, ${kept} kept`);
    return { deleted, kept };
  } catch (error) {
    console.warn("Error cleaning old cache entries:", error);
    return { deleted: 0, kept: 0 };
  }
}

/**
 * Get cache statistics
 */
export async function getCacheStats(): Promise<{
  totalEntries: number;
  totalSize: string;
  oldestEntry: Date | null;
  newestEntry: Date | null;
}> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const timestampKeys = keys.filter(k => k.startsWith(CACHE_TIMESTAMP_PREFIX));
    
    let totalSize = 0;
    let oldestTime = Number.MAX_SAFE_INTEGER;
    let newestTime = 0;

    for (const tsKey of timestampKeys) {
      const value = await AsyncStorage.getItem(tsKey);
      if (value) {
        const time = parseInt(value, 10);
        oldestTime = Math.min(oldestTime, time);
        newestTime = Math.max(newestTime, time);
        
        // Estimate size
        const dataKey = tsKey.replace(CACHE_TIMESTAMP_PREFIX, CACHE_PREFIX);
        const data = await AsyncStorage.getItem(dataKey);
        if (data) {
          totalSize += data.length;
        }
      }
    }

    return {
      totalEntries: timestampKeys.length,
      totalSize: `${(totalSize / 1024).toFixed(1)} KB`,
      oldestEntry: oldestTime === Number.MAX_SAFE_INTEGER ? null : new Date(oldestTime),
      newestEntry: newestTime === 0 ? null : new Date(newestTime)
    };
  } catch (error) {
    console.warn("Error getting cache stats:", error);
    return {
      totalEntries: 0,
      totalSize: '0 KB',
      oldestEntry: null,
      newestEntry: null
    };
  }
}