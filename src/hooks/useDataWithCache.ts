import { useCallback, useEffect, useState } from "react";
import { fetchWithCache, mutateWithQueue } from "../api/dataService";
import { getFromCache } from "../utils/cacheManager";
import { useIsOffline } from "./useIsOffline";

type UseDataOptions = {
  cacheKey?: string;
  autoFetch?: boolean;
  onSuccess?: (data: any) => void;
  onError?: (error: any) => void;
};

type UseDataReturn<T> = {
  data: T | null;
  loading: boolean;
  error: any;
  isCached: boolean;
  refetch: () => Promise<void>;
  isStale: boolean;
};

/**
 * Hook for fetching data with caching
 * Shows cached data immediately, updates with fresh data
 */

interface UseDataWithCacheOptions<T> {
  cacheKey?: string;
  autoFetch?: boolean;
  onSuccess?: (data: T) => void;
  onError?: (error: any) => void;
}

export function useDataWithCache<T>(
  endpoint: string,
  options: UseDataWithCacheOptions<T> = {},
) {
  const { cacheKey, autoFetch = true, onSuccess, onError } = options;

  const isOffline = useIsOffline();

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<any>(null);
  const [isCached, setIsCached] = useState<boolean>(false);
  const [isStale, setIsStale] = useState<boolean>(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      /**
       * 1️⃣ READ CACHE FIRST (instant UI)
       */
      if (cacheKey) {
        const cached = await getFromCache<T>(cacheKey);

        if (cached?.data) {
          setData(cached.data);
          setIsCached(true);
          setIsStale(cached.isStale);
          onSuccess?.(cached.data);
        }
      }

      /**
       * 2️⃣ OFFLINE → STOP HERE (but ensure loading is false)
       */
      if (isOffline) {
        setLoading(false);
        return;
      }

      /**
       * 3️⃣ ONLINE → FETCH FRESH DATA
       */
      const freshData = await fetchWithCache<T>(endpoint, cacheKey);

      setData(freshData);
      setIsCached(false);
      setIsStale(false);
      onSuccess?.(freshData);
    } catch (err) {
      /**
       * 4️⃣ NETWORK ERROR → FALLBACK TO CACHE
       */
      if (cacheKey) {
        const cached = await getFromCache<T>(cacheKey);

        if (cached?.data) {
          setData(cached.data);
          setIsCached(true);
          setIsStale(true);
          onSuccess?.(cached.data);
          return;
        }
      }

      setError(err);
      onError?.(err);
    } finally {
      setLoading(false);
    }
  }, [endpoint, cacheKey, isOffline]);

  /**
   * AUTO FETCH
   * - Runs on mount
   * - Re-runs when endpoint changes
   * - Re-runs when network comes back online
   */
  useEffect(() => {
    if (!autoFetch) return;
    fetchData();
  }, [fetchData, autoFetch]);

  return {
    data,
    loading,
    error,
    isCached,
    isStale,
    refetch: fetchData,
  };
}

/**
 * Hook for mutations (POST, PUT, PATCH) with optimistic updates
 */
export function useMutation() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const mutate = async (
    endpoint: string,
    payload: any,
    method: "POST" | "PUT" | "DELETE" | "PATCH" = "POST",
    optimisticData?: any,
  ) => {
    try {
      setLoading(true);
      setError(null);

      const result = await mutateWithQueue(
        endpoint,
        payload,
        method,
        optimisticData,
      );

      setLoading(false);
      return result;
    } catch (err: any) {
      setError(err);
      setLoading(false);
      throw err;
    }
  };

  return { mutate, loading, error };
}
