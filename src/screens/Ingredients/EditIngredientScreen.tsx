import InputField from "@/src/components/InputField";
import { useDataWithCache } from "@/src/hooks/useDataWithCache";
import { getFromCache, saveToCache } from "@/src/utils/cacheManager";
import { showToast } from "@/src/utils/toastUtil";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { mutateWithQueue } from "../../api/dataService";
import { useAuth } from "../../context/AuthContext";
import { useIsOffline } from "../../hooks/useIsOffline";

const SCREEN_NAME = "EditIngredientScreen";

export default function EditIngredientScreen() {
  const route = useRoute<any>();
  const { ingredientId } = route.params;
  const navigation = useNavigation();
  const { user } = useAuth();
  const isOffline = useIsOffline();

  // Component state management
  const [isMounted, setIsMounted] = useState(true);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [dryMatter, setDryMatter] = useState("");
  const [currentStock, setCurrentStock] = useState("");
  const [addQuantity, setAddQuantity] = useState("");
  const [userId, setUserId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  console.log(`🏪 ${SCREEN_NAME} initialized:`, {
    ingredientId,
    isOffline,
    userId: user?.id,
  });

  // ENHANCED: Use consistent cache keys pattern
  const cacheKey = `ingredient_${ingredientId}`;
  const listCacheKey = `ingredients_${user?.id}`;

  // ENHANCED: Better error handling with proper logging
  const {
    data: rawIngredient,
    loading,
    error,
    isCached,
    isStale,
    refetch,
  } = useDataWithCache<any>(`/ingredients/${ingredientId}`, {
    cacheKey,
    onError: (err) => {
      console.error(`❌ ${SCREEN_NAME} - Data fetch error:`, err);
      if (isMounted) {
        showToast({
          type: "error",
          text1: "Error",
          text2: "Failed to load ingredient details",
        });
      }
    },
  });

  // Handle different data structures safely
  const ingredient = rawIngredient?.data || rawIngredient;

  // Cleanup on unmount to prevent memory leaks
  useEffect(() => {
    setIsMounted(true);
    return () => {
      console.log(`🧹 ${SCREEN_NAME} - Cleanup on unmount`);
      setIsMounted(false);
    };
  }, []);

  // ENHANCED: Set navigation title with loading state
  useEffect(() => {
    if (isMounted) {
      navigation.setOptions({
        title: ingredient?.name ? `Edit ${ingredient.name}` : "Edit Ingredient",
      });
    }
  }, [navigation, ingredient?.name, isMounted]);

  // ENHANCED: Better data loading with comprehensive error handling
  useEffect(() => {
    if (!isMounted) return;

    if (ingredient) {
      console.log(`📝 ${SCREEN_NAME} - Loading ingredient data:`, ingredient);

      setName(ingredient.name || "");
      setPrice((ingredient.price || 0).toString());
      setDryMatter((ingredient.dryMatter || 0).toString());
      setCurrentStock((ingredient.currentStock || 0).toString());
      setUserId(ingredient.userId || user?.id || null);
    }
  }, [ingredient, user, isMounted]);

  const handleFocusRefetch = useCallback(async () => {
    if (!isMounted) return;

    console.log(`🔄 ${SCREEN_NAME} - Focus effect triggered`);

    // FIXED: In offline mode, handle both cached and non-cached scenarios
    if (isOffline) {
      console.log("📱 Offline mode - checking for cached data");

      // If no cached data in offline mode, initialize with default values for editing
      if (!ingredient && !loading) {
        console.log(
          "⚠️ No cached ingredient data, checking list cache for offline item",
        );

        // ENHANCED: Check if this is a temporary ID (offline item)
        const isTemporaryId = String(ingredientId).startsWith("temp_");

        if (isTemporaryId) {
          // This is an offline item with temporary ID, get it from list cache
          try {
            const listCacheData = await getFromCache(listCacheKey);
            let cachedIngredient = null;

            if (listCacheData?.data && Array.isArray(listCacheData.data)) {
              // Find by exact temporary ID match
              cachedIngredient = listCacheData.data.find(
                (item: any) =>
                  String(item.id) === String(ingredientId) ||
                  item._optimisticId === ingredientId,
              );
            }

            if (cachedIngredient) {
              console.log(
                "📋 Found offline ingredient in list cache:",
                cachedIngredient,
              );
              setName(cachedIngredient.name || "");
              setPrice((cachedIngredient.price || 0).toString());
              setDryMatter((cachedIngredient.dryMatter || 0).toString());
              setCurrentStock((cachedIngredient.currentStock || 0).toString());
              setUserId(cachedIngredient.userId || user?.id || null);

              // Also save to individual ingredient cache for future use
              await saveToCache(cacheKey, cachedIngredient);
            } else {
              console.log(
                "🆕 No offline ingredient found with ID:",
                ingredientId,
              );
              // Initialize with default values
              setName("Unknown Ingredient");
              setPrice("0");
              setDryMatter("0");
              setCurrentStock("0");
              setUserId(user?.id || null);
            }
          } catch (error) {
            console.warn(
              "Failed to check list cache for offline ingredient:",
              error,
            );
            // Fallback to default values
            setName("Offline Ingredient");
            setPrice("0");
            setDryMatter("0");
            setCurrentStock("0");
            setUserId(user?.id || null);
          }
        } else {
          // Regular ingredient ID but no cached data
          console.log(
            "🆕 Regular ingredient ID with no cached data, initializing defaults",
          );
          setName("Ingredient " + ingredientId);
          setPrice("0");
          setDryMatter("0");
          setCurrentStock("0");
          setUserId(user?.id || null);
        }
      }
      return;
    }

    // Online mode - try to refetch
    if (!ingredient || isStale) {
      await refetch();
    }
  }, [
    refetch,
    isMounted,
    isOffline,
    ingredient,
    loading,
    isStale,
    user?.id,
    ingredientId,
    listCacheKey,
    cacheKey,
  ]);

  useFocusEffect(
    React.useCallback(() => {
      handleFocusRefetch();
    }, [handleFocusRefetch]),
  );

  // ENHANCED: Form validation with better error messages
  const validateForm = (): boolean => {
    if (!name.trim()) {
      showToast({
        type: "error",
        text1: "Validation Error",
        text2: "Ingredient name is required",
      });
      return false;
    }

    const priceNum = Number(price);
    const dryMatterNum = Number(dryMatter);
    const addQtyNum = Number(addQuantity || 0);

    if (isNaN(priceNum) || priceNum <= 0) {
      showToast({
        type: "error",
        text1: "Invalid Price",
        text2: "Price must be greater than 0",
      });
      return false;
    }

    if (isNaN(dryMatterNum) || dryMatterNum < 0 || dryMatterNum > 100) {
      showToast({
        type: "error",
        text1: "Invalid Dry Matter",
        text2: "Dry matter must be between 0 and 100%",
      });
      return false;
    }

    if (addQuantity && (isNaN(addQtyNum) || addQtyNum < 0)) {
      showToast({
        type: "error",
        text1: "Invalid Quantity",
        text2: "Additional quantity must be 0 or greater",
      });
      return false;
    }

    return true;
  };

  // ENHANCED: Unified submit function with better error handling

  const submit = async () => {
    if (!validateForm() || !isMounted) {
      return;
    }

    if (saving) {
      console.log("Save already in progress");
      return;
    }

    setSaving(true);
    console.log(`💾 ${SCREEN_NAME} - Starting save operation`);

    try {
      const priceNum = Number(price);
      const dryMatterNum = Number(dryMatter);
      const quantityToAdd = addQuantity ? Number(addQuantity) : 0;
      const newStock = Number(currentStock) + quantityToAdd;

      // FIXED: Handle both update and create scenarios for offline mode
      const isTemporaryId = String(ingredientId).startsWith("temp_");
      const isNewIngredient =
        !ingredientId || (!ingredient && isOffline) || isTemporaryId;

      if (isNewIngredient || isTemporaryId) {
        console.log(
          `➕ ${SCREEN_NAME} - ${isTemporaryId ? "Updating offline" : "Creating new"} ingredient`,
        );

        // For offline items with temporary IDs, we need to update the existing cache entry
        const ingredientPayload = {
          name: name.trim(),
          price: priceNum,
          dryMatter: dryMatterNum,
          currentStock: newStock,
          userId: userId || user?.id,
        };

        let optimisticIngredient;

        if (isTemporaryId) {
          // Updating existing offline item - preserve the temporary ID
          optimisticIngredient = {
            id: ingredientId, // Keep the same temporary ID
            ...ingredientPayload,
            updatedAt: new Date().toISOString(),
            _isPending: isOffline,
            _optimisticId: ingredientId,
            _addedAt: new Date().toISOString(),
          };
        } else {
          // Creating completely new item
          const newOptimisticId = `temp_ingredient_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
          optimisticIngredient = {
            id: isOffline ? newOptimisticId : Date.now(),
            ...ingredientPayload,
            createdAt: new Date().toISOString(),
            _isPending: isOffline,
            _optimisticId: isOffline ? newOptimisticId : undefined,
            _addedAt: Date.now(),
          };
        }

        // Use the appropriate endpoint
        const endpoint = isTemporaryId
          ? `/ingredients/${ingredientId}`
          : "/ingredients";
        const method = isTemporaryId ? "PUT" : "POST";

        await mutateWithQueue(
          endpoint,
          ingredientPayload,
          method,
          optimisticIngredient,
          listCacheKey,
        );

        // Update individual cache
        await saveToCache(cacheKey, optimisticIngredient);

        showToast({
          type: "success",
          text1: isOffline ? "Updated Offline" : "Success",
          text2: isOffline
            ? "Changes saved offline. Will sync when online."
            : isTemporaryId
              ? "Offline ingredient updated successfully!"
              : "New ingredient created successfully!",
        });
      } else {
        // Updating existing ingredient with real server ID
        console.log(`✏️ ${SCREEN_NAME} - Updating existing ingredient`);

        const updatePayload = {
          name: name.trim(),
          price: priceNum,
          dryMatter: dryMatterNum,
        };

        console.log("🔄 Updating ingredient:", updatePayload);

        // Create optimistic update data
        const optimisticData = {
          id: ingredientId,
          name: name.trim(),
          price: priceNum,
          dryMatter: dryMatterNum,
          currentStock: newStock,
          userId: userId || user?.id,
          updatedAt: new Date().toISOString(),
          _isPending: isOffline,
        };

        await mutateWithQueue(
          `/ingredients/${ingredientId}`,
          updatePayload,
          "PUT",
          optimisticData,
          cacheKey,
        );

        // If quantity is being added, call the addStock endpoint
        if (quantityToAdd > 0) {
          if (!userId) {
            showToast({
              type: "error",
              text1: "Error",
              text2: "User information not found",
            });
            setSaving(false);
            return;
          }

          console.log("📦 Adding stock:", quantityToAdd);

          await mutateWithQueue(
            `/ingredients/${ingredientId}/add-stock`,
            {
              ingredientId: ingredientId,
              quantity: quantityToAdd,
              note: `Added ${quantityToAdd} kg via edit screen`,
              userId: userId,
            },
            "POST",
            null,
            cacheKey,
          );
        }

        // Update individual ingredient cache
        await saveToCache(cacheKey, optimisticData);

        // Update ingredient list cache
        if (userId) {
          try {
            const listCacheData = await getFromCache(listCacheKey);

            if (listCacheData?.data && Array.isArray(listCacheData.data)) {
              const updatedList = listCacheData.data.map((item: any) =>
                item.id === ingredientId
                  ? { ...item, ...optimisticData }
                  : item,
              );
              await saveToCache(listCacheKey, { data: updatedList });
            }
          } catch (cacheError) {
            console.warn("Failed to update list cache:", cacheError);
          }
        }

        if (quantityToAdd > 0) {
          showToast({
            type: "success",
            text1: "Success",
            text2: `Ingredient updated! Added: ${quantityToAdd} kg, New Stock: ${newStock} kg`,
          });
        } else {
          showToast({
            type: "success",
            text1: "Success",
            text2: isOffline
              ? "Ingredient updated offline - will sync when online"
              : "Ingredient updated successfully!",
          });
        }
      }

      if (isMounted) {
        navigation.goBack();
      }
    } catch (error: any) {
      console.error(`❌ ${SCREEN_NAME} - Save error:`, error);

      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Failed to save ingredient";

      showToast({
        type: "error",
        text1: "Error",
        text2: errorMessage,
      });
    } finally {
      if (isMounted) {
        setSaving(false);
      }
    }
  };
  // ENHANCED: Loading state with better UX
  if (loading && !isCached) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Loading ingredient details...</Text>
        {isOffline && (
          <Text style={styles.offlineText}>📱 Loading from cache...</Text>
        )}
      </View>
    );
  }

  // ENHANCED: Error state with retry and offline context
  if (error && !ingredient && !isOffline) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <Text style={styles.errorText}>Failed to load ingredient details</Text>
        <TouchableOpacity onPress={refetch} style={styles.retryButton}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // FIXED: In offline mode, allow editing even without cached ingredient data
  if (error && !ingredient && isOffline) {
    console.log(
      "📱 Offline mode with error - will render form with current state",
    );
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* ENHANCED: Cache/Offline Indicator */}
      {(isCached || isStale || isOffline) && (
        <View style={styles.cacheIndicator}>
          <Text style={styles.cacheText}>
            {isOffline
              ? "📱 Offline Mode - Changes will sync when online"
              : isCached
                ? "📂 Showing cached data"
                : "Showing cached data"}
            {isStale ? " (Outdated)" : ""}
          </Text>
        </View>
      )}

      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Edit Ingredient Details</Text>

        {/* ENHANCED: Info card with better visual feedback */}
        <View style={styles.infoCard}>
          <Text style={styles.ingredientName}>{name || "Loading..."}</Text>

          <View style={styles.stockRow}>
            <Text style={styles.stockInfo}>
              📦 Current Stock: {currentStock || "0"} kg
            </Text>
          </View>

          {addQuantity && Number(addQuantity) > 0 && (
            <View style={styles.stockRow}>
              <Text style={styles.newStockInfo}>
                ✅ New Stock:{" "}
                {(Number(currentStock) + Number(addQuantity)).toFixed(2)} kg
              </Text>
            </View>
          )}

          {isOffline && (
            <View style={styles.offlineWarning}>
              <Text style={styles.offlineWarningText}>
                📱 Offline: Changes will be saved locally and synced when online
              </Text>
            </View>
          )}
        </View>

        <InputField
          label="Ingredient Name *"
          value={name}
          onChangeText={setName}
          editable={!saving}
          placeholder="Enter ingredient name"
        />

        <InputField
          label="Price (₹/Kg) *"
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          editable={!saving}
          placeholder="e.g. 500"
        />

        <InputField
          label="Dry Matter (%) *"
          value={dryMatter}
          onChangeText={setDryMatter}
          keyboardType="decimal-pad"
          editable={!saving}
          placeholder="e.g. 30"
        />

        <InputField
          label="Add Quantity (kg)"
          value={addQuantity}
          onChangeText={setAddQuantity}
          keyboardType="decimal-pad"
          editable={!saving}
          placeholder="Enter quantity to add (e.g. 50)"
        />

        <TouchableOpacity
          onPress={submit}
          disabled={saving}
          style={[styles.saveBtn, saving && styles.disabled]}
        >
          {saving ? (
            <View style={styles.savingContent}>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.savingText}>
                {isOffline ? "Saving Offline..." : "Updating..."}
              </Text>
            </View>
          ) : (
            <Text style={styles.saveBtnText}>
              {isOffline ? "💾 Save Offline" : "✅ Update Ingredient"}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#F3F4F6",
  },

  centerContent: {
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },

  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#6B7280",
    fontWeight: "500",
  },

  offlineText: {
    marginTop: 8,
    fontSize: 14,
    color: "#92400E",
    fontStyle: "italic",
  },

  cacheIndicator: {
    backgroundColor: "#FEF3C7",
    padding: 12,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#FDE68A",
  },

  cacheText: {
    fontSize: 12,
    color: "#92400E",
    fontWeight: "500",
    textAlign: "center",
  },

  errorText: {
    fontSize: 16,
    color: "#DC2626",
    textAlign: "center",
    marginBottom: 20,
    fontWeight: "600",
  },

  offlineErrorText: {
    fontSize: 14,
    color: "#92400E",
    textAlign: "center",
    marginTop: 10,
    fontStyle: "italic",
  },

  retryButton: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },

  retryButtonText: {
    color: "#fff",
    fontWeight: "600",
  },

  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 20,
    color: "#111827",
  },

  infoCard: {
    backgroundColor: "#fff",
    padding: 18,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },

  ingredientName: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 16,
    color: "#111827",
  },

  stockRow: {
    marginBottom: 8,
  },

  stockInfo: {
    fontSize: 16,
    fontWeight: "500",
    color: "#374151",
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: "#FEF3C7",
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#F59E0B",
  },

  newStockInfo: {
    fontSize: 16,
    fontWeight: "600",
    color: "#059669",
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: "#D1FAE5",
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: "#10B981",
  },

  offlineWarning: {
    marginTop: 12,
    padding: 12,
    backgroundColor: "#FEF3C7",
    borderRadius: 8,
    borderColor: "#F59E0B",
    borderWidth: 1,
  },

  offlineWarningText: {
    fontSize: 13,
    color: "#92400E",
    fontWeight: "500",
    textAlign: "center",
  },

  saveBtn: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 50,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },

  savingContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  savingText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16,
  },

  saveBtnText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "700",
    fontSize: 16,
  },

  disabled: {
    opacity: 0.7,
  },
});
