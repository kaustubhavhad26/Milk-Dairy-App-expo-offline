import { API } from "./api";
import {
  getFromEnhancedCache,
  saveToEnhancedCache,
  mergeWithCache,
  addToCache,
  cleanOldCacheEntries
} from "../utils/enhancedCacheManager";
import { resolveNetwork } from "../network/NetworkManager";
import { saveAndQueue } from "../network/offlineQueue";

export interface FetchOptions {
  cacheKey?: string;
  keyField?: string;
  enableMerging?: boolean;
  forceRefresh?: boolean;
  maxAge?: number;
}

export interface MutationOptions {
  cacheKey?: string;
  keyField?: string;
  optimisticData?: any;
  method?: "POST" | "PUT" | "PATCH" | "DELETE";
  enableQueue?: boolean;
}

/**
 * Enhanced data service with 30-day rolling cache and advanced merging
 */

/**
 * Fetch data with enhanced caching strategy
 * 1. Check cache first (show immediately)
 * 2. Fetch from server 
 * 3. Merge server data with valid cached data
 * 4. Remove duplicates and old entries
 */
export async function fetchWithEnhancedCache<T>(
  endpoint: string,
  options: FetchOptions = {}
): Promise<T> {
  const {
    cacheKey,
    keyField = 'id',
    enableMerging = true,
    forceRefresh = false,
    maxAge = 30 * 24 * 60 * 60 * 1000 // 30 days
  } = options;

  const key = cacheKey || endpoint.replace(/\//g, '_');

  console.log(`🔄 Fetching: ${endpoint} (cache: ${key}, merge: ${enableMerging})`);

  try {
    // Clean old cache entries periodically
    if (Math.random() < 0.05) { // 5% chance
      cleanOldCacheEntries();
    }

    let cachedData: T | null = null;

    // 1. Get cached data first (unless forcing refresh)
    if (!forceRefresh) {
      const cached = await getFromEnhancedCache<T>(key);
      if (cached?.data) {
        cachedData = cached.data;
        
        // If data is fresh enough, return it
        const age = Date.now() - cached.timestamp;
        if (age < maxAge && !cached.isStale) {
          console.log(`✅ Cache hit: ${key} (${Math.round(age / (1000 * 60))} min old)`);
          return cached.data;
        }
      }
    }

    // 2. Fetch from server
    console.log(`🌐 Server fetch: ${endpoint}`);
    const response = await API.get(endpoint);
    const serverData = response.data;

    if (!serverData) {
      throw new Error('No data received from server');
    }

    let finalData = serverData;

    // 3. Merge with cache if enabled and data is array
    if (enableMerging && Array.isArray(serverData) && cachedData && Array.isArray(cachedData)) {
      console.log(`🔀 Merging server (${serverData.length}) with cache (${cachedData.length})`);
      finalData = await mergeWithCache(key, serverData, keyField);
    } else {
      // Save single item or non-merged array
      await saveToEnhancedCache(key, finalData, {
        dataType: Array.isArray(finalData) ? 'list' : 'single',
        keyField
      });
    }

    console.log(`✅ Fetch complete: ${endpoint} (${Array.isArray(finalData) ? finalData.length : 1} records)`);
    return finalData;

  } catch (error) {
    console.error(`❌ Fetch failed: ${endpoint}`, error);
    
    // Fallback to cache if available
    if (!forceRefresh) {
      const cached = await getFromEnhancedCache<T>(key);
      if (cached?.data) {
        console.log(`🔄 Using cached data as fallback: ${key}`);
        return cached.data;
      }
    }
    
    throw error;
  }
}

/**
 * Mutation with enhanced queue and cache management
 */
export async function mutateWithEnhancedQueue<T = any>(
  endpoint: string,
  payload: any,
  options: MutationOptions = {}
): Promise<T> {
  const {
    cacheKey,
    keyField = 'id',
    optimisticData,
    method = "POST",
    enableQueue = true
  } = options;

  console.log(`🚀 Mutation: ${method} ${endpoint}`);

  const { canSend } = await resolveNetwork();

  // Online: Direct API call
  if (canSend) {
    try {
      const response = await API.request({
        url: endpoint,
        method,
        data: payload,
      });

      console.log(`✅ Mutation success: ${endpoint}`);

      // Update cache if provided
      if (cacheKey && response.data) {
        await updateCacheAfterMutation(cacheKey, response.data, keyField, method);
      }

      return response.data;
    } catch (error) {
      console.error(`❌ Mutation failed: ${endpoint}`, error);
      
      if (!enableQueue) {
        throw error;
      }
      
      // Fall through to offline handling
    }
  }

  // Offline or failed: Queue and optimistic update
  if (enableQueue) {
    console.log(`📴 Queueing mutation: ${endpoint}`);
    
    await saveAndQueue({
      endpoint,
      method: method as "POST" | "PUT" | "PATCH",
      payload,
    });

    // Optimistic cache update
    if (cacheKey && optimisticData) {
      await addToCache(cacheKey, optimisticData, keyField, true);
    }
  }

  return optimisticData || payload;
}

/**
 * Batch fetch multiple endpoints with caching
 */
export async function fetchMultipleWithEnhancedCache<T extends Record<string, any>>(
  requests: Array<{ endpoint: string; cacheKey?: string; keyField?: string }>,
  options: { enableMerging?: boolean; forceRefresh?: boolean } = {}
): Promise<T> {
  const results = {} as T;
  const { enableMerging = true, forceRefresh = false } = options;

  console.log(`📦 Batch fetch: ${requests.length} endpoints`);

  try {
    const fetchPromises = requests.map(async (req) => {
      const key = req.endpoint.split('/').pop() || req.endpoint;
      const data = await fetchWithEnhancedCache(req.endpoint, {
        cacheKey: req.cacheKey || key,
        keyField: req.keyField,
        enableMerging,
        forceRefresh
      });
      return { key, data };
    });

    const responses = await Promise.allSettled(fetchPromises);
    
    responses.forEach((response, index) => {
      const key = requests[index].endpoint.split('/').pop() || `request_${index}`;
      
      if (response.status === 'fulfilled') {
        results[key as keyof T] = response.value.data as T[keyof T];
      } else {
        console.error(`Batch fetch failed for ${requests[index].endpoint}:`, response.reason);
        results[key as keyof T] = null as T[keyof T];
      }
    });

    console.log(`✅ Batch fetch complete: ${Object.keys(results).length} results`);
    return results;
  } catch (error) {
    console.error('Batch fetch error:', error);
    throw error;
  }
}

/**
 * Update cache after successful mutation
 */
async function updateCacheAfterMutation(
  cacheKey: string,
  newData: any,
  keyField: string,
  method: string
): Promise<void> {
  try {
    const cached = await getFromEnhancedCache<any[]>(cacheKey);
    
    if (!cached?.data || !Array.isArray(cached.data)) {
      // Cache doesn't exist or isn't an array, just save the new data
      await saveToEnhancedCache(cacheKey, [newData], {
        dataType: 'list',
        keyField
      });
      return;
    }

    let updatedData = [...cached.data];

    switch (method) {
      case 'POST':
        // Add new item, remove any pending version
        updatedData = updatedData.filter(item => 
          !(item._isPending && item[keyField] === newData[keyField])
        );
        updatedData.unshift(newData);
        break;

      case 'PUT':
      case 'PATCH':
        // Update existing item
        const updateIndex = updatedData.findIndex(item => 
          item[keyField] === newData[keyField]
        );
        if (updateIndex >= 0) {
          updatedData[updateIndex] = newData;
        } else {
          updatedData.unshift(newData);
        }
        break;

      case 'DELETE':
        // Remove item
        updatedData = updatedData.filter(item => 
          item[keyField] !== newData[keyField]
        );
        break;
    }

    await saveToEnhancedCache(cacheKey, updatedData, {
      dataType: 'list',
      keyField
    });

    console.log(`🔄 Cache updated after ${method}: ${cacheKey}`);
  } catch (error) {
    console.warn('Cache update after mutation failed:', error);
  }
}

/**
 * Direct API call without caching (for simple operations)
 */
export async function callApiDirect<T = any>(
  endpoint: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET",
  data?: any
): Promise<T> {
  console.log(`⚡ Direct API: ${method} ${endpoint}`);
  
  const response = await API.request({
    url: endpoint,
    method,
    data,
  });

  return response.data;
}

/**
 * Get cache info for debugging
 */
export async function getCacheInfo(cacheKey: string) {
  try {
    const cached = await getFromEnhancedCache(cacheKey);
    
    if (!cached) {
      return { exists: false };
    }

    return {
      exists: true,
      timestamp: new Date(cached.timestamp),
      isStale: cached.isStale,
      source: cached.source,
      recordCount: Array.isArray(cached.data) ? cached.data.length : 1,
      sizeEstimate: JSON.stringify(cached.data).length,
    };
  } catch (error) {
    return { exists: false, error: error instanceof Error ? error.message : String(error) };
  }
}