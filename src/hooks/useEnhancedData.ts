import { useCallback, useEffect, useState } from "react";
import { API } from "../api/api";
import { useIsOffline } from "./useIsOffline";
import {
  getFromEnhancedCache,
  saveToEnhancedCache,
  mergeWithCache,
  addToCache,
  cleanOldCacheEntries,
} from "../utils/enhancedCacheManager";

export type LoadingState = 
  | 'idle' 
  | 'loading-cached' 
  | 'loading-server' 
  | 'syncing' 
  | 'merging' 
  | 'saving' 
  | 'error';

export type DataSource = 'cache' | 'server' | 'merged';

interface UseEnhancedDataOptions<T> {
  cacheKey?: string;
  keyField?: string; // Field to use for duplicate detection (default: 'id')
  autoFetch?: boolean;
  refreshOnMount?: boolean;
  enableMerging?: boolean; // Merge server data with cache (default: true)
  maxAge?: number; // Max age in milliseconds before considering data stale
  onSuccess?: (data: T, source: DataSource) => void;
  onError?: (error: any) => void;
  onLoadingStateChange?: (state: LoadingState) => void;
}

interface UseEnhancedDataReturn<T> {
  data: T | null;
  loading: boolean;
  loadingState: LoadingState;
  error: any;
  source: DataSource | null;
  isStale: boolean;
  lastUpdated: Date | null;
  refetch: () => Promise<void>;
  refresh: () => Promise<void>; // Force refresh from server
  addOptimistic: (item: any) => Promise<void>; // Add item optimistically to cache
  updateCache: (data: T) => Promise<void>; // Manual cache update
  clearCache: () => Promise<void>; // Clear cache for this key
}

/**
 * Enhanced hook for data fetching with 30-day rolling cache,
 * duplicate prevention, and detailed loading states
 */
export function useEnhancedData<T>(
  endpoint: string,
  options: UseEnhancedDataOptions<T> = {}
): UseEnhancedDataReturn<T> {
  const {
    cacheKey,
    keyField = 'id',
    autoFetch = true,
    refreshOnMount = false,
    enableMerging = true,
    maxAge = 30 * 24 * 60 * 60 * 1000, // 30 days
    onSuccess,
    onError,
    onLoadingStateChange
  } = options;

  const isOffline = useIsOffline();
  
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingState, setLoadingState] = useState<LoadingState>('idle');
  const [error, setError] = useState<any>(null);
  const [source, setSource] = useState<DataSource | null>(null);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const key = cacheKey || endpoint.replace(/\//g, '_');

  const updateLoadingState = useCallback((state: LoadingState) => {
    setLoadingState(state);
    onLoadingStateChange?.(state);
  }, [onLoadingStateChange]);

  const loadFromCache = useCallback(async (): Promise<T | null> => {
    if (!key) return null;
    
    try {
      updateLoadingState('loading-cached');
      const cached = await getFromEnhancedCache<T>(key);
      
      if (cached?.data) {
        setData(cached.data);
        setSource('cache');
        setIsStale(cached.isStale);
        setLastUpdated(new Date(cached.lastUpdated));
        onSuccess?.(cached.data, 'cache');
        return cached.data;
      }
      
      return null;
    } catch (err) {
      console.warn('Cache load error:', err);
      return null;
    }
  }, [key, onSuccess, updateLoadingState]);

  const fetchFromServer = useCallback(async (skipCache: boolean = false): Promise<T | null> => {
    try {
      updateLoadingState('loading-server');
      
      const response = await API.get(endpoint);
      const serverData = response.data;
      
      if (!serverData) {
        throw new Error('No data received from server');
      }

      let finalData = serverData;
      
      // Merge with cache if enabled and data is array
      if (enableMerging && Array.isArray(serverData) && !skipCache && key) {
        updateLoadingState('merging');
        finalData = await mergeWithCache(key, serverData, keyField);
        setSource('merged');
      } else {
        setSource('server');
      }

      // Save to cache
      if (key) {
        updateLoadingState('saving');
        await saveToEnhancedCache(key, finalData, {
          dataType: Array.isArray(finalData) ? 'list' : 'single',
          keyField,
        });
      }

      setData(finalData);
      setIsStale(false);
      setLastUpdated(new Date());
      onSuccess?.(finalData, source!);
      
      return finalData;
    } catch (err) {
      console.error('Server fetch error:', err);
      throw err;
    }
  }, [endpoint, enableMerging, key, keyField, onSuccess, source, updateLoadingState]);

  const fetchData = useCallback(async (forceRefresh: boolean = false) => {
    try {
      setLoading(true);
      setError(null);
      updateLoadingState('loading-cached');

      // Clean old cache entries periodically (every 10th fetch)
      if (Math.random() < 0.1) {
        cleanOldCacheEntries();
      }

      // 1. Try to load from cache first (unless force refreshing)
      if (!forceRefresh) {
        const cachedData = await loadFromCache();
        if (cachedData && isOffline) {
          // Offline with cache data - we're done
          updateLoadingState('idle');
          setLoading(false);
          return;
        }
      }

      // 2. If offline and no cache, show error
      if (isOffline) {
        throw new Error('No internet connection and no cached data available');
      }

      // 3. Fetch from server
      updateLoadingState('syncing');
      await fetchFromServer(forceRefresh);
      
    } catch (err) {
      console.error('Fetch error:', err);
      
      // If server fails, try to fall back to cache
      if (!isOffline && !forceRefresh) {
        const cachedData = await loadFromCache();
        if (cachedData) {
          console.log('Server failed, using cached data');
          updateLoadingState('idle');
          setLoading(false);
          return;
        }
      }
      
      setError(err);
      onError?.(err);
      updateLoadingState('error');
    } finally {
      setLoading(false);
      if (loadingState !== 'error') {
        updateLoadingState('idle');
      }
    }
  }, [isOffline, loadFromCache, fetchFromServer, loadingState, updateLoadingState, onError]);

  const refresh = useCallback(async () => {
    await fetchData(true);
  }, [fetchData]);

  const addOptimistic = useCallback(async (item: any) => {
    if (!key || !Array.isArray(data)) return;

    try {
      // Add to cache optimistically
      await addToCache(key, item, keyField, true);
      
      // Update local state optimistically
      setData(prevData => {
        if (!Array.isArray(prevData)) return prevData;
        return [{ ...item, _isPending: true }, ...prevData] as T;
      });
    } catch (err) {
      console.error('Optimistic update error:', err);
    }
  }, [key, data, keyField]);

  const updateCache = useCallback(async (newData: T) => {
    if (!key) return;

    try {
      await saveToEnhancedCache(key, newData, {
        dataType: Array.isArray(newData) ? 'list' : 'single',
        keyField,
      });
      setData(newData);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Cache update error:', err);
    }
  }, [key, keyField]);

  const clearCache = useCallback(async () => {
    if (!key) return;
    
    try {
      // Clear from AsyncStorage by removing all related keys
      // This would need to be implemented in enhancedCacheManager
      setData(null);
      setSource(null);
      setIsStale(false);
      setLastUpdated(null);
    } catch (err) {
      console.error('Cache clear error:', err);
    }
  }, [key]);

  // Auto fetch on mount or when dependencies change
  useEffect(() => {
    if (!autoFetch) return;
    
    fetchData(refreshOnMount);
  }, [autoFetch, refreshOnMount]); // Removed fetchData from deps to prevent loops

  // Refetch when coming back online
  useEffect(() => {
    if (!isOffline && data && source === 'cache') {
      fetchData(false);
    }
  }, [isOffline]); // Removed other deps to prevent loops

  return {
    data,
    loading,
    loadingState,
    error,
    source,
    isStale,
    lastUpdated,
    refetch: () => fetchData(false),
    refresh,
    addOptimistic,
    updateCache,
    clearCache,
  };
}