// import AsyncStorage from "@react-native-async-storage/async-storage";
// import { useNavigation } from "@react-navigation/native";
// import React, { useCallback, useEffect, useState } from "react";
// import {
//   ActivityIndicator,
//   KeyboardAvoidingView,
//   Platform,
//   ScrollView,
//   StyleSheet,
//   Text,
//   TouchableOpacity,
// } from "react-native";

// import { mutateWithQueue } from "../../api/dataService";
// import InputField from "../../components/InputField";
// import { useAuth } from "../../context/AuthContext";
// import { showToast } from "../../utils/toastUtil";

// export default function AddIngredientScreen() {
//   const navigation = useNavigation<any>();
//   const { user } = useAuth();

//   const [name, setName] = useState("");
//   const [price, setPrice] = useState("");
//   const [dryMatter, setDryMatter] = useState("");
//   const [stock, setStock] = useState("");
//   const [saving, setSaving] = useState(false);

//   useEffect(() => {
//     navigation.setOptions({ title: "Add Ingredient" });
//   }, [navigation]);

//   const validateForm = (): boolean => {
//     if (!name.trim()) {
//       showToast({ type: "error", text1: "Error", text2: "Name is required" });
//       return false;
//     }

//     const priceNum = Number(price);
//     const dryMatterNum = Number(dryMatter);
//     const stockNum = Number(stock);

//     if (isNaN(priceNum) || priceNum <= 0) {
//       showToast({
//         type: "error",
//         text1: "Invalid Price",
//         text2: "Price must be greater than 0",
//       });
//       return false;
//     }

//     if (isNaN(dryMatterNum) || dryMatterNum < 0 || dryMatterNum > 100) {
//       showToast({
//         type: "error",
//         text1: "Invalid Dry Matter",
//         text2: "Dry matter must be between 0 and 100",
//       });
//       return false;
//     }

//     if (isNaN(stockNum) || stockNum < 0) {
//       showToast({
//         type: "error",
//         text1: "Invalid Stock",
//         text2: "Stock must be 0 or greater",
//       });
//       return false;
//     }

//     return true;
//   };

//   const submit = useCallback(async () => {
//     if (!user?.id) {
//       showToast({
//         type: "error",
//         text1: "Error",
//         text2: "You must be logged in",
//       });
//       return;
//     }

//     if (!validateForm()) {
//       return;
//     }

//     if (saving) return;

//     setSaving(true);

//     try {
//       const token = await AsyncStorage.getItem("token");
//       if (!token) {
//         throw new Error("Session expired");
//       }

//       const priceNum = Number(price);
//       const dryMatterNum = Number(dryMatter);
//       const stockNum = Number(stock);

//       // Create optimistic item for UI feedback
//       const optimisticItem = {
//         id: Date.now(), // Temporary ID
//         name: name.trim(),
//         price: priceNum,
//         currentStock: stockNum,
//         dryMatter: dryMatterNum,
//         userId: user.id,
//         createdAt: new Date().toISOString(),
//       };

//       const cacheKey = `ingredients_${user.id}`;

//       // Network request payload
//       const networkPayload = {
//         name: name.trim(),
//         price: priceNum,
//         currentStock: stockNum,
//         userId: user.id,
//         dryMatter: dryMatterNum,
//       };

//       console.log("🚀 Sending ingredient to server:", networkPayload);

//       // FIXED: Let mutateWithQueue handle ALL cache updates
//       // Don't manually update cache here to avoid conflicts
//       await mutateWithQueue(
//         "/ingredients",
//         networkPayload,
//         "POST",
//         optimisticItem,
//         cacheKey,
//       );

//       showToast({
//         type: "success",
//         text1: "Success",
//         text2: "Ingredient added successfully",
//       });

//       // Clear form
//       setName("");
//       setPrice("");
//       setDryMatter("");
//       setStock("");

//       navigation.goBack();
//     } catch (error: any) {
//       console.error("❌ Add ingredient error:", error);
//       console.error("Error details:", error.response?.data);

//       if (error.message?.includes("Session")) {
//         await AsyncStorage.multiRemove(["token", "user"]);
//         showToast({
//           type: "error",
//           text1: "Session expired",
//           text2: "Please log in again",
//         });
//         navigation.navigate("Login");
//         return;
//       }

//       const errorMessage =
//         error.response?.data?.message || "Failed to add ingredient";

//       showToast({
//         type: "error",
//         text1: "Error",
//         text2: errorMessage,
//       });
//     } finally {
//       setSaving(false);
//     }
//   }, [name, price, dryMatter, stock, user, navigation, saving]);

//   return (
//     <KeyboardAvoidingView
//       style={{ flex: 1 }}
//       behavior={Platform.OS === "ios" ? "padding" : "height"}
//     >
//       <ScrollView
//         style={styles.container}
//         contentContainerStyle={{ paddingBottom: 100 }}
//         keyboardShouldPersistTaps="handled"
//       >
//         <Text style={styles.title}>Add Ingredient</Text>

//         <InputField
//           label="Ingredient Name *"
//           value={name}
//           onChangeText={setName}
//           editable={!saving}
//           placeholder="e.g., Corn Silage"
//         />

//         <InputField
//           label="Price (Rs/Kg) *"
//           value={price}
//           onChangeText={setPrice}
//           keyboardType="decimal-pad"
//           editable={!saving}
//           placeholder="0.00"
//         />

//         <InputField
//           label="Dry Matter (%) *"
//           value={dryMatter}
//           keyboardType="decimal-pad"
//           onChangeText={setDryMatter}
//           editable={!saving}
//           placeholder="0-100"
//         />

//         <InputField
//           label="Stock (kg) *"
//           value={stock}
//           keyboardType="decimal-pad"
//           onChangeText={setStock}
//           editable={!saving}
//           placeholder="0.00"
//         />

//         <TouchableOpacity
//           onPress={submit}
//           disabled={saving}
//           style={[styles.saveBtn, saving && styles.disabled]}
//         >
//           {saving ? (
//             <ActivityIndicator size="small" color="#fff" />
//           ) : (
//             <Text style={styles.saveText}>Save</Text>
//           )}
//         </TouchableOpacity>
//       </ScrollView>
//     </KeyboardAvoidingView>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     padding: 20,
//     backgroundColor: "#F3F4F6",
//   },
//   title: {
//     fontSize: 24,
//     fontWeight: "700",
//     marginBottom: 20,
//     color: "#000",
//   },
//   saveBtn: {
//     backgroundColor: "#2563EB",
//     padding: 14,
//     borderRadius: 12,
//     marginTop: 20,
//     alignItems: "center",
//     justifyContent: "center",
//     minHeight: 50,
//   },
//   saveText: {
//     color: "#fff",
//     textAlign: "center",
//     fontWeight: "700",
//   },
//   disabled: {
//     opacity: 0.6,
//   },
// });
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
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
import InputField from "../../components/InputField";
import { useAuth } from "../../context/AuthContext";
import { useIsOffline } from "../../hooks/useIsOffline";
import { showToast } from "../../utils/toastUtil";

const SCREEN_NAME = "AddIngredientScreen";

export default function AddIngredientScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const isOffline = useIsOffline();

  // Component state management
  const [isMounted, setIsMounted] = useState(true);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [dryMatter, setDryMatter] = useState("");
  const [stock, setStock] = useState("");
  const [saving, setSaving] = useState(false);

  console.log(`➕ ${SCREEN_NAME} initialized:`, { 
    isOffline, 
    userId: user?.id 
  });

  // Cleanup on unmount to prevent memory leaks
  useEffect(() => {
    setIsMounted(true);
    return () => {
      console.log(`🧹 ${SCREEN_NAME} - Cleanup on unmount`);
      setIsMounted(false);
    };
  }, []);

  // ENHANCED: Set navigation title with offline context
  useEffect(() => {
    if (isMounted) {
      navigation.setOptions({ 
        title: isOffline ? "Add Ingredient (Offline)" : "Add Ingredient"
      });
    }
  }, [navigation, isOffline, isMounted]);

  // ENHANCED: Form validation with better error messages
  const validateForm = (): boolean => {
    if (!name.trim()) {
      showToast({ 
        type: "error", 
        text1: "Validation Error", 
        text2: "Ingredient name is required" 
      });
      return false;
    }

    if (name.trim().length < 2) {
      showToast({
        type: "error",
        text1: "Validation Error",
        text2: "Ingredient name must be at least 2 characters",
      });
      return false;
    }

    const priceNum = Number(price);
    const dryMatterNum = Number(dryMatter);
    const stockNum = Number(stock);

    if (isNaN(priceNum) || priceNum <= 0) {
      showToast({
        type: "error",
        text1: "Invalid Price",
        text2: "Price must be greater than 0",
      });
      return false;
    }

    if (priceNum > 10000) {
      showToast({
        type: "error",
        text1: "Invalid Price",
        text2: "Price seems too high. Please verify.",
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

    if (isNaN(stockNum) || stockNum < 0) {
      showToast({
        type: "error",
        text1: "Invalid Stock",
        text2: "Stock must be 0 or greater",
      });
      return false;
    }

    if (stockNum > 100000) {
      showToast({
        type: "error",
        text1: "Invalid Stock",
        text2: "Stock amount seems too high. Please verify.",
      });
      return false;
    }

    return true;
  };

  // ENHANCED: Unified submit function with better error handling and offline support
  const submit = useCallback(async () => {
    if (!isMounted) return;

    if (!user?.id) {
      showToast({
        type: "error",
        text1: "Authentication Error",
        text2: "You must be logged in to add ingredients",
      });
      return;
    }

    if (!validateForm()) {
      return;
    }

    if (saving) {
      console.log(`⚠️ ${SCREEN_NAME} - Save already in progress`);
      return;
    }

    setSaving(true);
    console.log(`💾 ${SCREEN_NAME} - Starting add operation`);

    try {
      // ENHANCED: Better token validation
      const token = await AsyncStorage.getItem("token");
      if (!token) {
        throw new Error("Session expired");
      }

      const priceNum = Number(price);
      const dryMatterNum = Number(dryMatter);
      const stockNum = Number(stock);

      // ENHANCED: Create optimistic item with proper structure
      const optimisticId = `temp_ingredient_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const optimisticItem = {
        id: isOffline ? optimisticId : Date.now(), // Use string ID for offline items
        name: name.trim(),
        price: priceNum,
        currentStock: stockNum,
        dryMatter: dryMatterNum,
        userId: user.id,
        createdAt: new Date().toISOString(),
        _isPending: isOffline, // Mark as pending if offline
        _optimisticId: isOffline ? optimisticId : undefined,
        _addedAt: Date.now(),
      };

      // ENHANCED: Use consistent cache key pattern
      const cacheKey = `ingredients_${user.id}`;

      // Network request payload
      const networkPayload = {
        name: name.trim(),
        price: priceNum,
        currentStock: stockNum,
        userId: user.id,
        dryMatter: dryMatterNum,
      };

      console.log(`🚀 ${SCREEN_NAME} - Adding ingredient:`, {
        payload: networkPayload,
        isOffline,
        optimisticId: optimisticItem._optimisticId,
      });

      // ENHANCED: Use unified mutateWithQueue with optimistic data
      await mutateWithQueue(
        "/ingredients",
        networkPayload,
        "POST",
        optimisticItem, // Provide optimistic data for immediate UI update
        cacheKey,
      );

      if (isMounted) {
        // ENHANCED: Context-aware success message
        const successMessage = isOffline
          ? "Ingredient saved offline. Will sync when online."
          : "Ingredient added successfully";

        showToast({
          type: "success",
          text1: isOffline ? "Saved Offline" : "Success",
          text2: successMessage,
        });

        // Clear form only on success
        setName("");
        setPrice("");
        setDryMatter("");
        setStock("");

        navigation.goBack();
      }

    } catch (error: any) {
      console.error(`❌ ${SCREEN_NAME} - Add failed:`, error);
      console.error("Error details:", error.response?.data);

      if (!isMounted) return;

      // ENHANCED: Better error handling
      if (error.message?.includes("Session") || error.response?.status === 401) {
        await AsyncStorage.multiRemove(["token", "user"]);
        showToast({
          type: "error",
          text1: "Session Expired",
          text2: "Please log in again",
        });
        navigation.navigate("Login");
        return;
      }

      // Network errors in offline mode
      if (isOffline && error.message?.includes("Network")) {
        showToast({
          type: "error",
          text1: "Offline Error",
          text2: "Unable to save ingredient offline. Please try again.",
        });
        return;
      }

      const errorMessage = error.response?.data?.message || 
        error.message || 
        "Failed to add ingredient";

      showToast({
        type: "error",
        text1: isOffline ? "Offline Save Failed" : "Add Failed",
        text2: errorMessage,
      });

    } finally {
      if (isMounted) {
        setSaving(false);
      }
    }
  }, [name, price, dryMatter, stock, user, navigation, saving, isOffline, isMounted]);

  // ENHANCED: Better user validation
  if (!user?.id) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <Text style={styles.errorText}>
          ⚠️ You must be logged in to add ingredients
        </Text>
        <TouchableOpacity 
          onPress={() => navigation.navigate("Login")} 
          style={styles.loginButton}
        >
          <Text style={styles.loginButtonText}>Go to Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* ENHANCED: Offline Indicator */}
      {isOffline && (
        <View style={styles.offlineIndicator}>
          <Text style={styles.offlineText}>
            📱 Offline Mode - Ingredient will be saved locally and synced when online
          </Text>
        </View>
      )}

      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: 100 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Add New Ingredient</Text>

        {/* ENHANCED: Info card for better UX */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>📦 Ingredient Information</Text>
          <Text style={styles.infoText}>
            Fill in the details below to add a new ingredient to your inventory.
          </Text>
          {isOffline && (
            <Text style={styles.offlineInfoText}>
              💡 Changes will be saved offline and synced automatically when you&apos;re back online.
            </Text>
          )}
        </View>

        <InputField
          label="Ingredient Name *"
          value={name}
          onChangeText={setName}
          editable={!saving}
          placeholder="e.g., Corn Silage, Wheat Bran"
          maxLength={50}
        />

        <InputField
          label="Price (₹/Kg) *"
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          editable={!saving}
          placeholder="e.g., 45.50"
        />

        <InputField
          label="Dry Matter (%) *"
          value={dryMatter}
          keyboardType="decimal-pad"
          onChangeText={setDryMatter}
          editable={!saving}
          placeholder="e.g., 30.5 (0-100)"
        />

        <InputField
          label="Initial Stock (kg) *"
          value={stock}
          keyboardType="decimal-pad"
          onChangeText={setStock}
          editable={!saving}
          placeholder="e.g., 1000.00"
        />

        {/* ENHANCED: Summary card before save */}
        {/* {name && price && dryMatter && stock && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>📋 Summary</Text>
            <Text style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Name:</Text> {name}
            </Text>
            <Text style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Price:</Text> ₹{price}/kg
            </Text>
            <Text style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Dry Matter:</Text> {dryMatter}%
            </Text>
            <Text style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Stock:</Text> {stock} kg
            </Text>
            <Text style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Total Value:</Text> ₹{(Number(price || 0) * Number(stock || 0)).toFixed(2)}
            </Text>
          </View>
        )} */}

        <TouchableOpacity
          onPress={submit}
          disabled={saving}
          style={[styles.saveBtn, saving && styles.disabled]}
        >
          {saving ? (
            <View style={styles.savingContent}>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.savingText}>
                {isOffline ? "Saving Offline..." : "Adding Ingredient..."}
              </Text>
            </View>
          ) : (
            <Text style={styles.saveText}>
              {isOffline ? "💾 Save Offline" : "✅ Add Ingredient"}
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

  errorText: {
    fontSize: 16,
    color: "#DC2626",
    textAlign: "center",
    marginBottom: 20,
    fontWeight: "600",
  },

  loginButton: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },

  loginButtonText: {
    color: "#fff",
    fontWeight: "600",
  },

  offlineIndicator: {
    backgroundColor: "#FEF3C7",
    padding: 12,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#FDE68A",
  },

  offlineText: {
    fontSize: 12,
    color: "#92400E",
    fontWeight: "500",
    textAlign: "center",
  },

  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 20,
    color: "#111827",
  },

  infoCard: {
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },

  infoTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 8,
  },

  infoText: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },

  offlineInfoText: {
    fontSize: 13,
    color: "#92400E",
    fontStyle: "italic",
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },

  summaryCard: {
    backgroundColor: "#EFF6FF",
    padding: 16,
    borderRadius: 12,
    marginTop: 10,
    marginBottom: 10,
    borderColor: "#DBEAFE",
    borderWidth: 1,
  },

  summaryTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1E40AF",
    marginBottom: 12,
  },

  summaryItem: {
    fontSize: 14,
    color: "#374151",
    marginBottom: 4,
  },

  summaryLabel: {
    fontWeight: "600",
    color: "#1F2937",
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

  saveText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "700",
    fontSize: 16,
  },

  disabled: {
    opacity: 0.7,
  },
});