import {
  cleanupSyncedItems,
  mergeOfflineDataWithServer,
  mutateWithQueue,
} from "@/src/api/dataService";
import { useDataWithCache } from "@/src/hooks/useDataWithCache";
import { useIsOffline } from "@/src/hooks/useIsOffline";
import { showToast } from "@/src/utils/toastUtil";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const SCREEN_NAME = "AnimalNumbersScreen";

export default function AnimalNumbersScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { groupId, groupTitle, userId } = route.params;
  const isOffline = useIsOffline();

  // Add state to track if component is mounted to prevent crashes
  const [isMounted, setIsMounted] = useState(true);
  const [animals, setAnimals] = useState<any[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  console.log("animal numbers screen params:", { routeParams: route.params });

  // Unique cache key for this group and user (consistent with other screens)
  const cacheKey = `animals_${userId}_${groupId}`;
  const endpoint = `/animals/group/${groupId}/${userId}`;

  // FIXED: Add error boundary and better error handling
  const {
    data: rawData,
    loading,
    error,
    refetch,
    isCached,
    isStale,
  } = useDataWithCache<any>(endpoint, {
    cacheKey,
    onError: (err) => {
      console.error(`${SCREEN_NAME} - Data fetch error:`, err);
      if (isMounted) {
        showToast({
          type: "error",
          text1: "Error",
          text2: "Failed to load animals",
        });
      }
    },
  });

  // Cleanup on unmount
  useEffect(() => {
    setIsMounted(true);
    return () => {
      setAnimals([]);
      setIsMounted(false);
    };
  }, []);

  // FIXED: Process data safely to prevent crashes
  useEffect(() => {
    if (!isMounted) return;

    try {
      let processedAnimals: any[] = [];

      if (Array.isArray(rawData?.data)) {
        processedAnimals = rawData.data;
      } else if (Array.isArray(rawData)) {
        processedAnimals = rawData;
      } else if (rawData?.animals && Array.isArray(rawData.animals)) {
        processedAnimals = rawData.animals;
      }

      setAnimals(processedAnimals);
      console.log(
        `${SCREEN_NAME} - Processed animals:`,
        processedAnimals.length,
      );
    } catch (error) {
      console.error(`${SCREEN_NAME} - Data processing error:`, error);
      setAnimals([]);
    }
  }, [rawData, isMounted]);

  const handleFocusRefetch = useCallback(async () => {
    if (!isMounted) return;

    console.log(`${SCREEN_NAME} - Focus effect triggered`);

    // If returning from add screen and we're online, merge offline data with server
    if (!isOffline) {
      try {
        console.log(`${SCREEN_NAME} - Merging offline data with server...`);
        await mergeOfflineDataWithServer(endpoint, cacheKey);

        // Clean up any synced items (remove _isPending flags)
        setTimeout(() => {
          cleanupSyncedItems(cacheKey).catch(console.warn);
        }, 2000); // Give time for UI to update before cleanup
      } catch (error) {
        console.warn("Merge failed, falling back to refetch:", error);
      }
    }

    // Always refetch to get latest data
    await refetch();
  }, [refetch, isMounted, isOffline, endpoint, cacheKey]);

  useFocusEffect(
    React.useCallback(() => {
      handleFocusRefetch();
    }, [handleFocusRefetch]),
  );

  useEffect(() => {
    if (isMounted) {
      nav.setOptions({ title: groupTitle || `Group ${groupId}` });
    }
  }, [groupId, groupTitle, nav, isMounted]);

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
        await mergeOfflineDataWithServer(endpoint, cacheKey);
        await refetch();
      }
    } catch (error) {
      console.error("Manual refresh failed:", error);
      showToast({
        type: "error",
        text1: "Refresh Failed",
        text2: "Unable to refresh animal list",
      });
    } finally {
      setIsRefreshing(false);
    }
  }, [refetch, isMounted, isOffline, isRefreshing, endpoint, cacheKey]);

  const handleDelete = useCallback(
    (animal: any) => {
      if (!isMounted) return;

      Alert.alert(
        "Move to Non-Milking Group",
        `Move Animal #${animal.animalNumber || animal.id} to Group 10 (Non-Milking)?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Move",
            style: "destructive",
            onPress: async () => {
              if (!isMounted) return;

              try {
                // Offline-safe mutation
                await mutateWithQueue(
                  `/animals/${animal.id}/move-group`,
                  { newGroupId: 10, userId },
                  "PUT",
                  null,
                  cacheKey,
                );

                if (isMounted) {
                  showToast({
                    type: "success",
                    text1: "Animal Moved",
                    text2: `Animal #${animal.animalNumber || animal.id} moved to Group 10`,
                  });

                  // Trigger refetch to get latest data
                  await refetch();
                }
              } catch (error) {
                console.error("Error moving animal:", error);
                if (isMounted) {
                  showToast({
                    type: "error",
                    text1: "Error",
                    text2: "Failed to move animal",
                  });
                }
              }
            },
          },
        ],
      );
    },
    [isMounted, userId, cacheKey, refetch],
  );

  const handleEdit = useCallback(
    (animal: any) => {
      if (!isMounted) return;

      if (groupId === 10) {
        nav.navigate("UpdateNonMilkAnimalInfo", {
          animalNumber: animal.animalNumber,
          groupId,
          userId,
        });
      } else if (groupId < 4) {
        nav.navigate("UpdateMilkAnimalInfo", {
          animalNumber: animal.animalNumber,
          groupId,
          userId,
        });
      } else {
        nav.navigate("UpdateNonMilkAnimalInfo", {
          animalNumber: animal.animalNumber,
          groupId,
          userId,
        });
      }
    },
    [groupId, userId, nav, isMounted],
  );

  const handleAddAnimal = useCallback(() => {
    if (!isMounted) return;

    console.log(
      `${SCREEN_NAME} - Add button pressed, navigating with groupId:`,
      groupId,
      "userId:",
      userId,
    );
    if (groupId < 4) {
      nav.navigate("MilkAnimalInfo", { groupId, userId });
    } else {
      nav.navigate("NonMilkAnimalInfo", { groupId, userId });
    }
  }, [groupId, userId, nav, isMounted]);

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
  if (loading && !isCached && animals.length === 0) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading animals...</Text>
      </View>
    );
  }

  // return (
  //   <View style={styles.container}>
  //     {/* Cache/Offline Indicator */}
  //     {(isCached || isStale || isOffline) && (
  //       <View style={styles.cacheIndicator}>
  //         <Text style={styles.cacheText}>
  //           {isOffline ? "📱 Offline Mode" : "Showing cached data"}
  //           {isStale ? " (Stale)" : ""}
  //         </Text>
  //       </View>
  //     )}

  //     {/* Error State */}
  //     {error && !loading && animals.length === 0 && !isOffline && (
  //       <View style={styles.errorContainer}>
  //         <Text style={styles.errorText}>Failed to load animals.</Text>
  //         <TouchableOpacity onPress={refetch} style={styles.retryButton}>
  //           <Text style={styles.retryText}>Retry</Text>
  //         </TouchableOpacity>
  //       </View>
  //     )}

  //     <FlatList
  //       data={animals}
  //       keyExtractor={(item, index) => {
  //         // FIXED: More robust key extraction
  //         if (item?.id) return String(item.id);
  //         if (item?.animalNumber) return `animal-${item.animalNumber}-${index}`;
  //         return `fallback-${index}`;
  //       }}
  //       contentContainerStyle={styles.listContent}
  //       refreshing={loading || isRefreshing}
  //       onRefresh={handleManualRefresh}
  //       removeClippedSubviews={true} // Performance optimization
  //       maxToRenderPerBatch={10} // Performance optimization
  //       ListHeaderComponent={
  //         groupId !== 10 ? (
  //           <TouchableOpacity
  //             onPress={handleAddAnimal}
  //             style={styles.addButton}
  //           >
  //             <Text style={styles.addButtonText}>➕ Add New Animal</Text>
  //           </TouchableOpacity>
  //         ) : null
  //       }
  //       renderItem={({ item }) => {
  //         // FIXED: Add null check to prevent crashes
  //         if (!item) return null;

  //         const isPending = item._isPending;

  //         return (
  //           <View style={[styles.card, isPending && styles.pendingCard]}>
  //             <View style={styles.iconBox}>
  //               <MaterialCommunityIcons name="cow" size={26} color="#2563EB" />
  //             </View>
  //             <View style={styles.itemContent}>
  //               <Text style={styles.itemText}>
  //                 Animal #{item.animalNumber || item.id || "N/A"}
  //               </Text>
  //               {isPending && (
  //                 <Text style={styles.pendingText}>⏳ Pending sync</Text>
  //               )}
  //             </View>
  //             <TouchableOpacity
  //               style={styles.editBtn}
  //               onPress={() => handleEdit(item)}
  //             >
  //               <Feather
  //                 name={groupId === 10 ? "eye" : "edit-2"}
  //                 size={18}
  //                 color="#2563EB"
  //               />
  //             </TouchableOpacity>
  //             {groupId !== 10 && (
  //               <TouchableOpacity
  //                 style={styles.deleteBtn}
  //                 onPress={() => handleDelete(item)}
  //               >
  //                 <Feather name="trash-2" size={18} color="#EF4444" />
  //               </TouchableOpacity>
  //             )}
  //           </View>
  //         );
  //       }}
  //       ListEmptyComponent={
  //         !loading ? (
  //           <View style={styles.emptyBox}>
  //             <MaterialCommunityIcons
  //               name="cow-off"
  //               size={60}
  //               color="#CBD5E1"
  //             />
  //             <Text style={styles.emptyTitle}>No animals added</Text>
  //             <Text style={styles.emptyText}>
  //               Tap on Add New Animal to get started
  //             </Text>
  //           </View>
  //         ) : null
  //       }
  //     />
  //   </View>
  // );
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

      {/* FIXED: Error State - Only show error when online and no cached data */}
      {error && !loading && animals.length === 0 && !isOffline && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Failed to load animals.</Text>
          <TouchableOpacity onPress={refetch} style={styles.retryButton}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ENHANCED: Offline mode with no cached data - show friendly message instead of error */}
      {isOffline && !loading && animals.length === 0 && (
        <View style={styles.offlineEmptyContainer}>
          <MaterialCommunityIcons name="wifi-off" size={60} color="#CBD5E1" />
          <Text style={styles.offlineEmptyTitle}>No cached data available</Text>
          <Text style={styles.offlineEmptyText}>
            You&apos;re offline and no animals have been cached for this group
            yet.
            {groupId !== 10 &&
              " You can still add new animals that will sync when you're back online."}
          </Text>
          {groupId !== 10 && (
            <TouchableOpacity
              onPress={handleAddAnimal}
              style={styles.offlineAddButton}
            >
              <Text style={styles.offlineAddButtonText}>
                ➕ Add Animal Offline
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Main content - only show if not in offline empty state */}
      {!(isOffline && !loading && animals.length === 0) && (
        <FlatList
          data={animals}
          keyExtractor={(item, index) => {
            // FIXED: More robust key extraction
            if (item?.id) return String(item.id);
            if (item?.animalNumber)
              return `animal-${item.animalNumber}-${index}`;
            return `fallback-${index}`;
          }}
          contentContainerStyle={styles.listContent}
          refreshing={loading || isRefreshing}
          onRefresh={handleManualRefresh}
          removeClippedSubviews={true} // Performance optimization
          maxToRenderPerBatch={10} // Performance optimization
          ListHeaderComponent={
            groupId !== 10 ? (
              <TouchableOpacity
                onPress={handleAddAnimal}
                style={styles.addButton}
              >
                <Text style={styles.addButtonText}>➕ Add New Animal</Text>
              </TouchableOpacity>
            ) : null
          }
          renderItem={({ item }) => {
            // FIXED: Add null check to prevent crashes
            if (!item) return null;

            const isPending = item._isPending;

            return (
              <View style={[styles.card, isPending && styles.pendingCard]}>
                <View style={styles.iconBox}>
                  <MaterialCommunityIcons
                    name="cow"
                    size={26}
                    color="#2563EB"
                  />
                </View>
                <View style={styles.itemContent}>
                  <Text style={styles.itemText}>
                    Animal #{item.animalNumber || item.id || "N/A"}
                  </Text>
                  {isPending && (
                    <Text style={styles.pendingText}>⏳ Pending sync</Text>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.editBtn}
                  onPress={() => handleEdit(item)}
                >
                  <Feather
                    name={groupId === 10 ? "eye" : "edit-2"}
                    size={18}
                    color="#2563EB"
                  />
                </TouchableOpacity>
                {groupId !== 10 && (
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(item)}
                  >
                    <Feather name="trash-2" size={18} color="#EF4444" />
                  </TouchableOpacity>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            !loading ? (
              <View style={styles.emptyBox}>
                <MaterialCommunityIcons
                  name="cow-off"
                  size={60}
                  color="#CBD5E1"
                />
                <Text style={styles.emptyTitle}>No animals added</Text>
                <Text style={styles.emptyText}>
                  Tap on Add New Animal to get started
                </Text>
              </View>
            ) : null
          }
        />
      )}
    </View>
  );
}

/* ================= STYLES ================= */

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

  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 18,
    borderRadius: 12,
    marginBottom: 16,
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

  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },

  itemContent: {
    flex: 1,
  },

  itemText: {
    fontSize: 18,
    fontWeight: "500",
    color: "#1F2937",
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
  offlineEmptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  offlineEmptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 8,
    color: "#374151",
    textAlign: "center",
  },
  offlineEmptyText: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },

  offlineAddButton: {
    backgroundColor: "#F59E0B",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },

  offlineAddButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
  },
});
