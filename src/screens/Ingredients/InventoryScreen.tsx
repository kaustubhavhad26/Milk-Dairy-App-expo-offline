import { Feather } from "@expo/vector-icons";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  cleanupSyncedItems,
  mergeOfflineDataWithServer,
  mutateWithQueue,
} from "@/src/api/dataService";
import { useAuth } from "@/src/context/AuthContext";
import { getFromCache, saveToCache } from "@/src/utils/cacheManager"; // Add this import
import { showToast } from "@/src/utils/toastUtil";
import { useDataWithCache } from "../../hooks/useDataWithCache";
import { useIsOffline } from "../../hooks/useIsOffline";

// Helper to convert string to Title Case
function toTitleCase(str: string) {
  return str.replace(
    /\w\S*/g,
    (txt) => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase(),
  );
}

type Ingredient = {
  id: number;
  name: string;
  price?: number;
  currentStock?: number;
  dryMatter?: number;
  userId?: number;
  _isPending?: boolean; // Add this property to fix the error
};

const SCREEN_NAME = "InventoryScreen";

export default function InventoryScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();
  const isOffline = useIsOffline();

  // Add state to track if component is mounted to prevent crashes
  const [isMounted, setIsMounted] = useState(true);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const userId = route.params?.userId ?? user?.id;

  console.log("inventory screen params:", { userId, isOffline });

  // FIXED: Use consistent cache keys
  const cacheKey = `ingredients_${userId}`;
  const endpoint = `/ingredients?userId=${userId}`;

  // FIXED: Add error boundary and better error handling
  const {
    data: rawData,
    loading,
    error,
    isCached,
    isStale,
    refetch,
  } = useDataWithCache<any>(endpoint, {
    cacheKey,
    onError: (err) => {
      console.error(`${SCREEN_NAME} - Data fetch error:`, err);
      if (isMounted) {
        showToast({
          type: "error",
          text1: "Error",
          text2: "Failed to load ingredients",
        });
      }
    },
  });
  const cleanupTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    setIsMounted(true);
    return () => {
      setIngredients([]);
      setIsMounted(false);
      if (cleanupTimeoutRef.current) {
        clearTimeout(cleanupTimeoutRef.current);
      }
    };
  }, []);

  // FIXED: Process data safely to prevent crashes
  useEffect(() => {
    if (!isMounted) return;

    try {
      let processedIngredients: Ingredient[] = [];

      if (Array.isArray(rawData?.data)) {
        processedIngredients = rawData.data;
      } else if (Array.isArray(rawData)) {
        processedIngredients = rawData;
      }
      // Filter out deleted or pending items
      const filteredIngredients = processedIngredients.filter(
        (item) =>
          !item._isPending && // Not pending sync
          item.id &&
          typeof item.id === "number" && // Has real server ID
          !String(item.id).startsWith("temp_"), // Not a temp ID
      );
      setIngredients(filteredIngredients);
      console.log(
        `${SCREEN_NAME} - Processed ingredients:`,
        filteredIngredients.length,
      );
    } catch (error) {
      console.error(`${SCREEN_NAME} - Data processing error:`, error);
      setIngredients([]);
    }
  }, [rawData, isMounted]);

  // ENHANCED: Better focus effect with offline/online data merging
  const handleFocusRefetch = useCallback(async () => {
    if (!isMounted) return;

    console.log(`${SCREEN_NAME} - Focus effect triggered`);

    // If returning from add/edit screen and we're online, merge offline data with server
    if (!isOffline) {
      try {
        console.log(`${SCREEN_NAME} - Merging offline data with server...`);

        // ENHANCED: Get current cache before merging to track offline items
        const beforeMerge = await getFromCache(cacheKey);
        const offlineItems =
          beforeMerge &&
          typeof beforeMerge === "object" &&
          "data" in beforeMerge &&
          beforeMerge.data
            ? (Array.isArray((beforeMerge as any).data)
                ? (beforeMerge as any).data
                : (beforeMerge as any).data.data || []
              ).filter((item: any) => item._isPending)
            : [];

        console.log(`Found ${offlineItems.length} offline items to sync`);

        await mergeOfflineDataWithServer(endpoint, cacheKey);

        // FIXED: Only run cleanup if there were offline items, and handle component unmount
        if (offlineItems.length > 0) {
          const cleanupTimeoutId = setTimeout(async () => {
            if (!isMounted) return; // Check if still mounted

            try {
              // Get fresh data from cache after merge
              const afterMerge = await getFromCache(cacheKey);
              let mergedItems: any[] = [];

              if (
                afterMerge &&
                typeof afterMerge === "object" &&
                "data" in afterMerge &&
                afterMerge.data
              ) {
                mergedItems = Array.isArray(afterMerge.data)
                  ? afterMerge.data
                  : (afterMerge as any).data.data || [];
              }

              // Remove any items that still have _isPending flag or temp IDs
              const cleanedItems = mergedItems.filter((item: any) => {
                // Keep items that don't have _isPending flag AND have real server IDs
                return (
                  !item._isPending &&
                  item.id &&
                  typeof item.id === "number" &&
                  !String(item.id).startsWith("temp_")
                );
              });

              // Also add back any offline items that might not have been synced yet
              const stillOfflineItems = mergedItems.filter(
                (item: any) =>
                  item._isPending &&
                  item.id &&
                  String(item.id).startsWith("temp_"),
              );

              const finalItems = [...cleanedItems, ...stillOfflineItems];

              console.log(
                `Cleanup: ${mergedItems.length} -> ${finalItems.length} items`,
              );

              if (finalItems.length !== mergedItems.length) {
                // Update cache only if there were changes
                const finalData = Array.isArray(afterMerge?.data)
                  ? finalItems
                  : { data: finalItems };

                await saveToCache(cacheKey, finalData);

                // Trigger a refetch to update the UI
                if (isMounted) {
                  await refetch();
                }
              }
            } catch (error) {
              console.error("Error in cleanup:", error);
              // Don't throw - this is background cleanup
            }
          }, 2000); // Reduced timeout

          // Store timeout ID for cleanup on unmount
          return () => {
            clearTimeout(cleanupTimeoutId);
          };
        }
      } catch (error) {
        console.warn("Merge failed, falling back to refetch:", error);
      }
    }

    // Always refetch to get latest data
    await refetch();
  }, [refetch, isMounted, isOffline, endpoint, cacheKey]);

  // ENHANCED: Manual refresh with proper offline/online handling
  const handleManualRefresh = useCallback(async () => {
    if (!isMounted || isRefreshing) return;

    setIsRefreshing(true);

    try {
      if (isOffline) {
        // Offline: Just refetch cached data
        await refetch();
      } else {
        // Online: Merge offline data with server first, then refetch
        const beforeMerge = await getFromCache(cacheKey);
        const offlineItems =
          beforeMerge &&
          typeof beforeMerge === "object" &&
          "data" in beforeMerge &&
          beforeMerge.data
            ? (Array.isArray((beforeMerge as any).data)
                ? (beforeMerge as any).data
                : (beforeMerge as any).data.data || []
              ).filter((item: any) => item._isPending)
            : [];

        await mergeOfflineDataWithServer(endpoint, cacheKey);

        // Only clean up if there were offline items
        if (offlineItems.length > 0) {
          await cleanupSyncedItems(cacheKey);
        }

        await refetch();
      }
    } catch (error) {
      console.error("Manual refresh failed:", error);
      showToast({
        type: "error",
        text1: "Refresh Failed",
        text2: "Unable to refresh ingredients list",
      });
    } finally {
      if (isMounted) {
        setIsRefreshing(false);
      }
    }
  }, [refetch, isMounted, isOffline, isRefreshing, endpoint, cacheKey]);
  useFocusEffect(
    React.useCallback(() => {
      handleFocusRefetch();
    }, [handleFocusRefetch]),
  );

  // FIXED: Use unified mutateWithQueue approach for delete operations
  const handleDelete = useCallback(
    (ingredientId: number, name: string) => {
      if (!isMounted) return;

      Alert.alert(
        "Delete Ingredient",
        `Are you sure you want to delete '${name}'?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              if (!isMounted) return;

              try {
                console.log("Deleting ingredient:", { ingredientId, name });

                // Optimistically remove from UI
                const optimisticData = ingredients.filter(
                  (ingredient) => ingredient.id !== ingredientId,
                );
                setIngredients(optimisticData);

                // Use mutateWithQueue for deletion and cache update
                await mutateWithQueue(
                  `/ingredients/${ingredientId}?userId=${userId}`,
                  { _delete: true },
                  "DELETE",
                  {
                    cacheKey: `ingredients_${userId}`,
                    optimisticData,
                  },
                );

                if (isMounted) {
                  showToast({
                    type: "success",
                    text1: "Deleted",
                    text2: "Ingredient deleted successfully",
                  });
                }
              } catch (error) {
                console.error("Error deleting ingredient:", error);
                // Revert optimistic update if error
                await refetch();
                if (isMounted) {
                  showToast({
                    type: "error",
                    text1: "Error",
                    text2: "Failed to delete ingredient",
                  });
                }
              }
            },
          },
        ],
      );
    },
    [isMounted, userId, ingredients, refetch],
  );

  const handleEdit = useCallback(
    (ingredientId: number) => {
      if (!isMounted) return;

      navigation.navigate("EditIngredient", {
        ingredientId,
      });
    },
    [navigation, isMounted],
  );

  const handleAddIngredient = useCallback(() => {
    if (!isMounted) return;

    navigation.navigate("AddIngredient");
  }, [navigation, isMounted]);

  // FIXED: Add loading state and error handling
  if (!userId) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>
          User not found. Please log in again.
        </Text>
      </View>
    );
  }

  // Show loading indicator for initial load
  if (loading && !isCached && ingredients.length === 0) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading ingredients...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Cache/Offline Indicator */}
      {(isCached || isStale || isOffline) && (
        <View style={styles.cacheIndicator}>
          <Text style={styles.cacheText}>
            {isOffline ? "📱 Offline Mode" : "Showing cached data"}
            {isStale ? " (Stale)" : ""}
          </Text>
        </View>
      )}

      {/* Error State */}
      {error && !loading && ingredients.length === 0 && !isOffline && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Failed to load ingredients.</Text>
          <TouchableOpacity onPress={refetch} style={styles.retryButton}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={ingredients}
        keyExtractor={(item, index) => {
          // FIXED: More robust key extraction
          if (item?.id) return String(item.id);
          return `ingredient-${index}`;
        }}
        contentContainerStyle={styles.listContent}
        refreshing={loading || isRefreshing}
        onRefresh={handleManualRefresh}
        removeClippedSubviews={true} // Performance optimization
        maxToRenderPerBatch={10} // Performance optimization
        ListHeaderComponent={
          <TouchableOpacity
            onPress={handleAddIngredient}
            style={styles.addButton}
          >
            <Text style={styles.addButtonText}>➕ Add Ingredient</Text>
          </TouchableOpacity>
        }
        renderItem={({ item }) => {
          // FIXED: Add null check to prevent crashes
          if (!item) return null;

          const isPending = item._isPending;

          return (
            <View style={[styles.groupRow, isPending && styles.pendingCard]}>
              <View style={styles.itemContent}>
                <Text style={styles.itemText}>{toTitleCase(item.name)}</Text>
                {item.currentStock !== undefined && (
                  <Text style={styles.stockText}>
                    Stock: {item.currentStock} kg
                  </Text>
                )}
                {isPending && (
                  <Text style={styles.pendingText}>⏳ Pending sync</Text>
                )}
              </View>

              <TouchableOpacity
                style={styles.editBtn}
                onPress={() => handleEdit(item.id)}
              >
                <Feather name="edit-2" size={18} color="#2563EB" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => handleDelete(item.id, item.name)}
              >
                <Feather name="trash-2" size={18} color="#EF4444" />
              </TouchableOpacity>
            </View>
          );
        }}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No ingredients found</Text>
              <Text style={styles.emptyText}>
                Tap on Add Ingredient to get started
              </Text>
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },

  centerContent: {
    justifyContent: "center",
    alignItems: "center",
  },

  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#666",
  },

  cacheIndicator: {
    backgroundColor: "#FEF3C7",
    padding: 12,
    alignItems: "center",
  },

  cacheText: {
    fontSize: 12,
    color: "#92400E",
    fontWeight: "500",
  },

  errorContainer: {
    padding: 20,
    alignItems: "center",
  },

  errorText: {
    textAlign: "center",
    color: "#DC2626",
    margin: 16,
    fontSize: 16,
  },

  retryButton: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 10,
  },

  retryText: {
    color: "#fff",
    fontWeight: "600",
  },

  listContent: {
    padding: 20,
  },

  addButton: {
    backgroundColor: "#10B981",
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
  },

  addButtonText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "600",
    fontSize: 16,
  },

  groupRow: {
    backgroundColor: "#ffffff",
    padding: 18,
    borderRadius: 12,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    elevation: 1,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },

  pendingCard: {
    backgroundColor: "#FEF3C7",
    borderColor: "#F59E0B",
    borderWidth: 1,
  },

  itemContent: {
    flex: 1,
  },

  itemText: {
    fontSize: 18,
    fontWeight: "500",
    color: "#1F2937",
  },

  stockText: {
    fontSize: 14,
    color: "#6B7280",
    marginTop: 2,
  },

  pendingText: {
    fontSize: 12,
    color: "#92400E",
    fontWeight: "500",
    marginTop: 2,
  },

  editBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },

  deleteBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FEE2E2",
    justifyContent: "center",
    alignItems: "center",
  },

  emptyBox: {
    alignItems: "center",
    marginTop: 40,
  },

  emptyTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: 12,
    color: "#334155",
  },

  emptyText: {
    fontSize: 14,
    color: "#64748B",
    marginTop: 6,
    textAlign: "center",
  },
});
