// import { resolveNetwork } from "../network/NetworkManager";
// import { saveAndQueue } from "../network/offlineQueue";
// import { clearCache, getFromCache, saveToCache } from "../utils/cacheManager";
// import { API } from "./api";

// /**
//  * GET with cache-first strategy
//  */
// export async function fetchWithCache<T>(
//   endpoint: string,
//   cacheKey?: string,
// ): Promise<T> {
//   const key = cacheKey || endpoint;

//   // 1️⃣ Cache first
//   const cached = await getFromCache<T>(key);
//   if (cached?.data) {
//     return cached.data;
//   }

//   // 2️⃣ Network
//   const response = await API.get(endpoint);
//   const data = response.data;

//   await saveToCache(key, { data });
//   return data;
// }

// /**
//  * ✅ UNIFIED: Handle both online and offline with proper cache management
//  */
// export async function mutateWithQueue(
//   endpoint: string,
//   payload: any,
//   method: "POST" | "PUT" | "PATCH" | "DELETE" | undefined = "POST",
//   optimisticData?: any,
//   cacheKey?: string,
// ): Promise<any> {
//   const { canSend } = await resolveNetwork();

//   // 🟢 ONLINE: Direct API call
//   if (canSend) {
//     try {
//       console.log("🚀 Online: Direct API call to", endpoint);

//       const response = await API.request({
//         url: endpoint,
//         method,
//         data: payload,
//       });

//       console.log("✅ Online request successful:", endpoint);

//       // FIXED: Always update cache when online to ensure list refreshes
//       if (cacheKey && response.data) {
//         await updateCacheWithNewItem(cacheKey, response.data, optimisticData);
//       }

//       return response.data;
//     } catch (error) {
//       console.log(
//         "❌ Online request failed, falling back to offline queue:",
//         endpoint,
//       );

//       // Fall through to offline handling
//     }
//   }

//   // 🔴 OFFLINE or FAILED: Save to queue and update cache optimistically
//   console.log("📴 Offline/Failed: Queueing request for", endpoint);

//   await saveAndQueue({ endpoint, method, payload });

//   // ✅ Update cache with optimistic data (marked as pending)
//   if (cacheKey && optimisticData) {
//     const optimisticWithPending = { ...optimisticData, _isPending: true };
//     await updateCacheWithOptimisticData(cacheKey, optimisticWithPending);
//   }

//   return optimisticData || payload;
// }

// /**
//  * ✅ FAST: Direct API call without cache overhead (for when you don't need caching)
//  */
// export async function mutateDirect(
//   endpoint: string,
//   payload: any,
//   method: "POST" | "PUT" | "PATCH" | "DELETE" | undefined = "POST",
// ): Promise<any> {
//   console.log("🚀 Direct API call to", endpoint);

//   const response = await API.request({
//     url: endpoint,
//     method,
//     data: payload,
//   });

//   console.log("✅ Direct request successful:", endpoint);
//   return response.data;
// }

// /**
//  * ✅ ENHANCED: Helper function to properly update array caches and handle duplicates
//  */
// async function updateCacheWithNewItem(
//   cacheKey: string,
//   newItem: any,
//   optimisticData?: any,
// ): Promise<void> {
//   try {
//     const cached = await getFromCache<any>(cacheKey);
//     console.log(`📋 Updating cache for ${cacheKey}:`, {
//       cached,
//       newItem,
//       optimisticData,
//     });

//     // Handle different cache formats
//     let existingData: any[] = [];
//     let isWrapped = false;

//     if (cached?.data) {
//       if (Array.isArray(cached.data)) {
//         existingData = cached.data;
//         isWrapped = true;
//       } else if (cached.data.data && Array.isArray(cached.data.data)) {
//         existingData = cached.data.data;
//         isWrapped = true;
//       }
//     }

//     console.log(
//       `📋 Existing data length: ${existingData.length}, Wrapped: ${isWrapped}`,
//     );

//     // FIXED: Remove pending item if this is a sync operation
//     let cleanedData = existingData;
//     if (optimisticData && optimisticData._isPending) {
//       console.log("🔄 Removing pending duplicate for sync operation");

//       cleanedData = existingData.filter((item) => {
//         // Remove the pending version by matching key identifiers
//         const isDuplicatePending =
//           item._isPending &&
//           // Match by animalNumber for animals
//           ((item.animalNumber &&
//             optimisticData.animalNumber &&
//             item.animalNumber === optimisticData.animalNumber) ||
//            // Match by name + userId for ingredients (since offline items have temp IDs)
//            (item.name &&
//              optimisticData.name &&
//              item.userId &&
//              optimisticData.userId &&
//              item.name.toLowerCase().trim() ===
//                optimisticData.name.toLowerCase().trim() &&
//              item.userId === optimisticData.userId) ||
//            // Match by real server ID (both must be numbers)
//            (item.id &&
//              optimisticData.id &&
//              typeof item.id === "number" &&
//              typeof optimisticData.id === "number" &&
//              item.id === optimisticData.id) ||
//            // Match by optimistic ID or timestamp
//            (item._optimisticId &&
//              optimisticData._optimisticId &&
//              item._optimisticId === optimisticData._optimisticId) ||
//            (item._addedAt &&
//              optimisticData._addedAt &&
//              item._addedAt === optimisticData._addedAt));

//         return !isDuplicatePending;
//       });

//       console.log(
//         `🗑️ Removed ${existingData.length - cleanedData.length} pending duplicates`,
//       );
//     }

//     // ENHANCED: Check if item already exists with better matching logic
//     const existingIndex = cleanedData.findIndex((item) => {
//       // Match by real server ID (both must be numbers)
//       if (
//         item.id &&
//         newItem.id &&
//         typeof item.id === "number" &&
//         typeof newItem.id === "number"
//       ) {
//         return item.id === newItem.id;
//       }

//       // Match by animalNumber for animals
//       if (item.animalNumber && newItem.animalNumber) {
//         return item.animalNumber === newItem.animalNumber;
//       }

//       // Match by name + userId for ingredients
//       if (item.name && newItem.name && item.userId && newItem.userId) {
//         return (
//           item.name.toLowerCase().trim() ===
//             newItem.name.toLowerCase().trim() && item.userId === newItem.userId
//         );
//       }

//       return false;
//     });

//     let updatedData: any[];
//     if (existingIndex !== -1) {
//       // Update existing item (replace and remove _isPending)
//       updatedData = [...cleanedData];
//       updatedData[existingIndex] = { ...newItem, _isPending: false };
//       console.log(`✅ Updated existing item in cache: ${cacheKey}`);
//     } else {
//       // ✅ Append new item to array (preserve existing server data)
//       const newItemWithoutPending = { ...newItem, _isPending: false };
//       updatedData = [...cleanedData, newItemWithoutPending];
//       console.log(
//         `✅ Added new item to cache: ${cacheKey}`,
//         updatedData.length,
//       );
//     }

//     // Save in the same format as original
//     const finalData = isWrapped ? { data: updatedData } : updatedData;
//     await saveToCache(cacheKey, finalData);

//     console.log(`💾 Cache updated successfully for ${cacheKey}`);
//   } catch (error) {
//     console.error("❌ Error updating cache:", error);
//   }
// }

// /**
//  * ✅ ENHANCED: Helper: Add optimistic data to cache (used for offline mode)
//  */
// async function updateCacheWithOptimisticData(
//   cacheKey: string,
//   optimisticData: any,
// ): Promise<void> {
//   try {
//     const cached = await getFromCache<any>(cacheKey);
//     console.log(`📋 Adding optimistic data to cache for ${cacheKey}:`, {
//       cached,
//       optimisticData,
//     });

//     // Handle different cache formats
//     let existingData: any[] = [];
//     let isWrapped = false;

//     if (cached?.data) {
//       if (Array.isArray(cached.data)) {
//         existingData = cached.data;
//         isWrapped = true;
//       } else if (cached.data.data && Array.isArray(cached.data.data)) {
//         existingData = cached.data.data;
//         isWrapped = true;
//       }
//     }

//     // FIXED: Check if this optimistic item already exists to prevent duplicates
//     const existingIndex = existingData.findIndex(
//       (item) =>
//         (item.animalNumber &&
//           optimisticData.animalNumber &&
//           item.animalNumber === optimisticData.animalNumber) ||
//         (item.id && optimisticData.id && item.id === optimisticData.id) ||
//         (item._addedAt &&
//           optimisticData._addedAt &&
//           item._addedAt === optimisticData._addedAt),
//     );

//     let updatedData: any[];
//     if (existingIndex !== -1) {
//       // Update existing item instead of adding duplicate
//       updatedData = [...existingData];
//       updatedData[existingIndex] = optimisticData;
//       console.log(`✅ Updated existing optimistic item in cache: ${cacheKey}`);
//     } else {
//       // ✅ Append optimistic item to array (preserve existing data)
//       updatedData = [...existingData, optimisticData];
//       console.log(
//         `✅ Added new optimistic data to cache: ${cacheKey}`,
//         updatedData.length,
//       );
//     }

//     // Save in the same format as original
//     const finalData = isWrapped ? { data: updatedData } : updatedData;
//     await saveToCache(cacheKey, finalData);
//   } catch (error) {
//     console.error("❌ Error updating cache with optimistic data:", error);
//   }
// }

// /**
//  * Fetch multiple endpoints
//  */
// export async function fetchMultipleWithCache<T extends Record<string, any>>(
//   requests: { endpoint: string; cacheKey: string }[],
// ): Promise<T> {
//   const results: Record<string, any> = {};

//   await Promise.all(
//     requests.map(async ({ endpoint, cacheKey }) => {
//       try {
//         results[cacheKey] = await fetchWithCache(endpoint, cacheKey);
//       } catch {
//         results[cacheKey] = null;
//       }
//     }),
//   );

//   return results as T;
// }

// /**
//  * Invalidate (clear) cache for a specific key
//  */
// export async function invalidateCache(cacheKey: string) {
//   await clearCache(cacheKey);
// }

// /**
//  * ✅ ENHANCED: Merge offline pending items with server data and remove duplicates
//  */
// export async function mergeOfflineDataWithServer<T>(
//   endpoint: string,
//   cacheKey: string,
// ): Promise<T> {
//   try {
//     const { canSend } = await resolveNetwork();

//     if (!canSend) {
//       // Still offline, return cached data
//       const cached = await getFromCache<T>(cacheKey);
//       return cached?.data || ([] as any);
//     }

//     // Get cached data (including offline items)
//     const cached = await getFromCache<any>(cacheKey);
//     console.log("🔄 Merging offline data with server for", cacheKey);

//     // Extract existing data
//     let cachedItems: any[] = [];
//     if (cached?.data) {
//       if (Array.isArray(cached.data)) {
//         cachedItems = cached.data;
//       } else if (cached.data.data && Array.isArray(cached.data.data)) {
//         cachedItems = cached.data.data;
//       }
//     }

//     // Get fresh server data
//     const response = await API.get(endpoint);
//     const serverData = response.data;

//     let serverItems: any[] = [];
//     if (Array.isArray(serverData)) {
//       serverItems = serverData;
//     } else if (serverData.data && Array.isArray(serverData.data)) {
//       serverItems = serverData.data;
//     }

//     // FIXED: Better merge logic to prevent duplicates
//     const offlineItems = cachedItems.filter((item: any) => item._isPending);

//     // Remove any server items that might match pending offline items
//     const cleanServerItems = serverItems.filter((serverItem) => {
//       const hasMatchingOffline = offlineItems.some(
//         (offlineItem) =>
//           (serverItem.animalNumber &&
//             offlineItem.animalNumber &&
//             serverItem.animalNumber === offlineItem.animalNumber) ||
//           (serverItem.id && offlineItem.id && serverItem.id === offlineItem.id),
//       );
//       return !hasMatchingOffline;
//     });

//     // Merge: cleaned server data + offline pending items
//     const mergedData = [...cleanServerItems, ...offlineItems];

//     // Save merged data in proper format
//     const finalData = Array.isArray(serverData)
//       ? mergedData
//       : { data: mergedData };
//     await saveToCache(cacheKey, finalData);

//     console.log(
//       `✅ Merged data - Server: ${cleanServerItems.length}, Offline: ${offlineItems.length}, Total: ${mergedData.length}`,
//     );

//     return finalData as T;
//   } catch (error) {
//     console.error("❌ Merge failed:", error);
//     // Return cached data on error
//     const cached = await getFromCache<T>(cacheKey);
//     return cached?.data || ([] as any);
//   }
// }

// /**
//  * ✅ NEW: Clean up synced items from cache (remove _isPending flag after successful sync)
//  */
// export async function cleanupSyncedItems(cacheKey: string): Promise<void> {
//   try {
//     const cached = await getFromCache<any>(cacheKey);

//     if (!cached?.data) return;

//     // Handle different cache formats
//     let existingData: any[] = [];
//     let isWrapped = false;

//     if (Array.isArray(cached.data)) {
//       existingData = cached.data;
//       isWrapped = true;
//     } else if (cached.data.data && Array.isArray(cached.data.data)) {
//       existingData = cached.data.data;
//       isWrapped = true;
//     }

//     // Remove _isPending flag from all items (they've been synced)
//     const cleanedData = existingData.map((item) => {
//       if (item._isPending) {
//         const { _isPending, ...cleanItem } = item;
//         return cleanItem;
//       }
//       return item;
//     });

//     // Save cleaned data
//     const finalData = isWrapped ? { data: cleanedData } : cleanedData;
//     await saveToCache(cacheKey, finalData);

//     console.log(`🧹 Cleaned up synced items in cache: ${cacheKey}`);
//   } catch (error) {
//     console.error("❌ Error cleaning up synced items:", error);
//   }
// }

// export default {
//   fetchWithCache,
//   mutateWithQueue,
//   mutateDirect,
//   fetchMultipleWithCache,
//   invalidateCache,
//   mergeOfflineDataWithServer,
//   cleanupSyncedItems,
// };
import { resolveNetwork } from "../network/NetworkManager";
import { saveAndQueue } from "../network/offlineQueue";
import { clearCache, getFromCache, saveToCache } from "../utils/cacheManager";
import { API } from "./api";

/**
 * GET with cache-first strategy
 */
export async function fetchWithCache<T>(
  endpoint: string,
  cacheKey?: string,
): Promise<T> {
  const key = cacheKey || endpoint;

  // 1️⃣ Cache first
  const cached = await getFromCache<T>(key);
  if (cached?.data) {
    return cached.data;
  }

  // 2️⃣ Network
  const response = await API.get(endpoint);
  const data = response.data;

  await saveToCache(key, { data });
  return data;
}

/**
 * ✅ UNIFIED: Handle both online and offline with proper cache management
 */
export async function mutateWithQueue(
  endpoint: string,
  payload: any,
  method: "POST" | "PUT" | "PATCH" | "DELETE" | undefined = "POST",
  optimisticData?: any,
  cacheKey?: string,
): Promise<any> {
  const { canSend } = await resolveNetwork();

  // 🟢 ONLINE: Direct API call
  if (canSend) {
    try {
      console.log("🚀 Online: Direct API call to", endpoint);

      const response = await API.request({
        url: endpoint,
        method,
        data: payload,
      });

      console.log("✅ Online request successful:", endpoint);

      // FIXED: Always update cache when online to ensure list refreshes
      if (cacheKey && response.data) {
        await updateCacheWithNewItem(cacheKey, response.data, optimisticData);
      }

      return response.data;
    } catch (error) {
      console.log(
        "❌ Online request failed, falling back to offline queue:",
        endpoint,
      );

      // Fall through to offline handling
    }
  }

  // 🔴 OFFLINE or FAILED: Save to queue and update cache optimistically
  console.log("📴 Offline/Failed: Queueing request for", endpoint);

  await saveAndQueue({ endpoint, method, payload });

  // ✅ Update cache with optimistic data (marked as pending)
  if (cacheKey && optimisticData) {
    const optimisticWithPending = { ...optimisticData, _isPending: true };
    await updateCacheWithOptimisticData(cacheKey, optimisticWithPending);
  }

  return optimisticData || payload;
}

/**
 * ✅ FAST: Direct API call without cache overhead (for when you don't need caching)
 */
export async function mutateDirect(
  endpoint: string,
  payload: any,
  method: "POST" | "PUT" | "PATCH" | "DELETE" | undefined = "POST",
): Promise<any> {
  console.log("🚀 Direct API call to", endpoint);

  const response = await API.request({
    url: endpoint,
    method,
    data: payload,
  });

  console.log("✅ Direct request successful:", endpoint);
  return response.data;
}

/**
 * ✅ ENHANCED: Helper function to properly update array caches and handle duplicates
 */
async function updateCacheWithNewItem(
  cacheKey: string,
  newItem: any,
  optimisticData?: any,
): Promise<void> {
  try {
    const cached = await getFromCache<any>(cacheKey);
    console.log(`📋 Updating cache for ${cacheKey}:`, {
      cached,
      newItem,
      optimisticData,
    });

    // Handle different cache formats
    let existingData: any[] = [];
    let isWrapped = false;

    if (cached?.data) {
      if (Array.isArray(cached.data)) {
        existingData = cached.data;
        isWrapped = true;
      } else if (cached.data.data && Array.isArray(cached.data.data)) {
        existingData = cached.data.data;
        isWrapped = true;
      }
    }

    console.log(
      `📋 Existing data length: ${existingData.length}, Wrapped: ${isWrapped}`,
    );

    // FIXED: Remove pending item if this is a sync operation
    let cleanedData = existingData;
    if (optimisticData && optimisticData._isPending) {
      console.log("🔄 Removing pending duplicate for sync operation");

      cleanedData = existingData.filter((item) => {
        // Remove the pending version by matching key identifiers
        const isDuplicatePending =
          item._isPending &&
          // Match by animalNumber for animals
          ((item.animalNumber &&
            optimisticData.animalNumber &&
            item.animalNumber === optimisticData.animalNumber) ||
            // Match by name + userId for ingredients (since offline items have temp IDs)
            (item.name &&
              optimisticData.name &&
              item.userId &&
              optimisticData.userId &&
              item.name.toLowerCase().trim() ===
                optimisticData.name.toLowerCase().trim() &&
              item.userId === optimisticData.userId) ||
            // Match by real server ID (both must be numbers)
            (item.id &&
              optimisticData.id &&
              typeof item.id === "number" &&
              typeof optimisticData.id === "number" &&
              item.id === optimisticData.id) ||
            // Match by optimistic ID or timestamp
            (item._optimisticId &&
              optimisticData._optimisticId &&
              item._optimisticId === optimisticData._optimisticId) ||
            (item._addedAt &&
              optimisticData._addedAt &&
              item._addedAt === optimisticData._addedAt));

        return !isDuplicatePending;
      });

      console.log(
        `🗑️ Removed ${existingData.length - cleanedData.length} pending duplicates`,
      );
    }

    // ENHANCED: Check if item already exists with better matching logic
    const existingIndex = cleanedData.findIndex((item) => {
      // Match by real server ID (both must be numbers)
      if (
        item.id &&
        newItem.id &&
        typeof item.id === "number" &&
        typeof newItem.id === "number"
      ) {
        return item.id === newItem.id;
      }

      // Match by animalNumber for animals
      if (item.animalNumber && newItem.animalNumber) {
        return item.animalNumber === newItem.animalNumber;
      }

      // Match by name + userId for ingredients
      if (item.name && newItem.name && item.userId && newItem.userId) {
        return (
          item.name.toLowerCase().trim() ===
            newItem.name.toLowerCase().trim() && item.userId === newItem.userId
        );
      }

      return false;
    });

    let updatedData: any[];
    if (existingIndex !== -1) {
      // Update existing item (replace and remove _isPending)
      updatedData = [...cleanedData];
      updatedData[existingIndex] = { ...newItem, _isPending: false };
      console.log(`✅ Updated existing item in cache: ${cacheKey}`);
    } else {
      // ✅ Append new item to array (preserve existing server data)
      const newItemWithoutPending = { ...newItem, _isPending: false };
      updatedData = [...cleanedData, newItemWithoutPending];
      console.log(
        `✅ Added new item to cache: ${cacheKey}`,
        updatedData.length,
      );
    }

    // Save in the same format as original
    const finalData = isWrapped ? { data: updatedData } : updatedData;
    await saveToCache(cacheKey, finalData);

    console.log(`💾 Cache updated successfully for ${cacheKey}`);
  } catch (error) {
    console.error("❌ Error updating cache:", error);
  }
}

/**
 * ✅ ENHANCED: Helper: Add optimistic data to cache (used for offline mode)
 */
async function updateCacheWithOptimisticData(
  cacheKey: string,
  optimisticData: any,
): Promise<void> {
  try {
    const cached = await getFromCache<any>(cacheKey);
    console.log(`📋 Adding optimistic data to cache for ${cacheKey}:`, {
      cached,
      optimisticData,
    });

    // Handle different cache formats
    let existingData: any[] = [];
    let isWrapped = false;

    if (cached?.data) {
      if (Array.isArray(cached.data)) {
        existingData = cached.data;
        isWrapped = true;
      } else if (cached.data.data && Array.isArray(cached.data.data)) {
        existingData = cached.data.data;
        isWrapped = true;
      }
    }

    // FIXED: Check if this optimistic item already exists to prevent duplicates
    const existingIndex = existingData.findIndex(
      (item) =>
        (item.animalNumber &&
          optimisticData.animalNumber &&
          item.animalNumber === optimisticData.animalNumber) ||
        (item.id && optimisticData.id && item.id === optimisticData.id) ||
        (item._addedAt &&
          optimisticData._addedAt &&
          item._addedAt === optimisticData._addedAt),
    );

    let updatedData: any[];
    if (existingIndex !== -1) {
      // Update existing item instead of adding duplicate
      updatedData = [...existingData];
      updatedData[existingIndex] = optimisticData;
      console.log(`✅ Updated existing optimistic item in cache: ${cacheKey}`);
    } else {
      // ✅ Append optimistic item to array (preserve existing data)
      updatedData = [...existingData, optimisticData];
      console.log(
        `✅ Added new optimistic data to cache: ${cacheKey}`,
        updatedData.length,
      );
    }

    // Save in the same format as original
    const finalData = isWrapped ? { data: updatedData } : updatedData;
    await saveToCache(cacheKey, finalData);
  } catch (error) {
    console.error("❌ Error updating cache with optimistic data:", error);
  }
}

/**
 * Fetch multiple endpoints
 */
export async function fetchMultipleWithCache<T extends Record<string, any>>(
  requests: { endpoint: string; cacheKey: string }[],
): Promise<T> {
  const results: Record<string, any> = {};

  await Promise.all(
    requests.map(async ({ endpoint, cacheKey }) => {
      try {
        results[cacheKey] = await fetchWithCache(endpoint, cacheKey);
      } catch {
        results[cacheKey] = null;
      }
    }),
  );

  return results as T;
}

/**
 * Invalidate (clear) cache for a specific key
 */
export async function invalidateCache(cacheKey: string) {
  await clearCache(cacheKey);
}

/**
 * ✅ ENHANCED: Merge offline pending items with server data and remove duplicates
 */
export async function mergeOfflineDataWithServer<T>(
  endpoint: string,
  cacheKey: string,
): Promise<T> {
  try {
    const { canSend } = await resolveNetwork();

    if (!canSend) {
      // Still offline, return cached data
      const cached = await getFromCache<T>(cacheKey);
      return cached?.data || ([] as any);
    }

    // Get cached data (including offline items)
    const cached = await getFromCache<any>(cacheKey);
    console.log("🔄 Merging offline data with server for", cacheKey);

    // Extract existing data
    let cachedItems: any[] = [];
    if (cached?.data) {
      if (Array.isArray(cached.data)) {
        cachedItems = cached.data;
      } else if (cached.data.data && Array.isArray(cached.data.data)) {
        cachedItems = cached.data.data;
      }
    }

    // Get fresh server data
    const response = await API.get(endpoint);
    const serverData = response.data;

    let serverItems: any[] = [];
    if (Array.isArray(serverData)) {
      serverItems = serverData;
    } else if (serverData.data && Array.isArray(serverData.data)) {
      serverItems = serverData.data;
    }

    // FIXED: Better merge logic to prevent duplicates
    const offlineItems = cachedItems.filter((item: any) => item._isPending);

    // Remove any server items that might match pending offline items
    const cleanServerItems = serverItems.filter((serverItem) => {
      const hasMatchingOffline = offlineItems.some(
        (offlineItem) =>
          (serverItem.animalNumber &&
            offlineItem.animalNumber &&
            serverItem.animalNumber === offlineItem.animalNumber) ||
          (serverItem.id && offlineItem.id && serverItem.id === offlineItem.id),
      );
      return !hasMatchingOffline;
    });

    // Merge: cleaned server data + offline pending items
    const mergedData = [...cleanServerItems, ...offlineItems];

    // Save merged data in proper format
    const finalData = Array.isArray(serverData)
      ? mergedData
      : { data: mergedData };
    await saveToCache(cacheKey, finalData);

    console.log(
      `✅ Merged data - Server: ${cleanServerItems.length}, Offline: ${offlineItems.length}, Total: ${mergedData.length}`,
    );

    return finalData as T;
  } catch (error) {
    console.error("❌ Merge failed:", error);
    // Return cached data on error
    const cached = await getFromCache<T>(cacheKey);
    return cached?.data || ([] as any);
  }
}

/**
 * ✅ NEW: Clean up synced items from cache (remove _isPending flag after successful sync)
 */
export async function cleanupSyncedItems(cacheKey: string): Promise<void> {
  try {
    const cached = await getFromCache<any>(cacheKey);

    if (!cached?.data) return;

    // Handle different cache formats
    let existingData: any[] = [];
    let isWrapped = false;

    if (Array.isArray(cached.data)) {
      existingData = cached.data;
      isWrapped = true;
    } else if (cached.data.data && Array.isArray(cached.data.data)) {
      existingData = cached.data.data;
      isWrapped = true;
    }

    // Remove _isPending flag from all items (they've been synced)
    const cleanedData = existingData.map((item) => {
      if (item._isPending) {
        const { _isPending, ...cleanItem } = item;
        return cleanItem;
      }
      return item;
    });

    // Save cleaned data
    const finalData = isWrapped ? { data: cleanedData } : cleanedData;
    await saveToCache(cacheKey, finalData);

    console.log(`🧹 Cleaned up synced items in cache: ${cacheKey}`);
  } catch (error) {
    console.error("❌ Error cleaning up synced items:", error);
  }
}

export default {
  fetchWithCache,
  mutateWithQueue,
  mutateDirect,
  fetchMultipleWithCache,
  invalidateCache,
  mergeOfflineDataWithServer,
  cleanupSyncedItems,
};
