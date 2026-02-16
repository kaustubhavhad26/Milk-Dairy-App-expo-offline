import { getFromCache, saveToCache } from "@/src/utils/cacheManager";
import { showToast } from "@/src/utils/toastUtil";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  NativeModules,
  PermissionsAndroid,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { API } from "../../api/api";
import { mutateWithQueue } from "../../api/dataService";

const { DualNetworking } = NativeModules;

// =========================
// ESP CONFIG - FIXED: Updated IP and WebSocket
// =========================
const ESP_WIFI_SSID = "EDMILK";
const ESP_WIFI_PASS = "12345678";
const ESP_WEBSOCKET_URL = "ws://192.168.80.1:81/"; // Changed to correct IP

// WebSocket data type
interface SensorData {
  type: string;
  weight: number;
  weight_stable: boolean;
  temperature: number;
  humidity: number;
  pressure: number;
  bmp280_ok: boolean;
  aht20_ok: boolean;
  timestamp: number;
}

// Interface for ingredient progress tracking
interface IngredientProgress {
  index: number;
  weight: number;
  isCompleted: boolean;
  mixLogs: any[];
}

export default function PrepareTmrScreen() {
  console.log("Rendering PrepareTmrScreen");
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const { groupId, userId } = route.params;
  // rationGroupId will be loaded dynamically
  const [rationGroupId, setRationGroupId] = useState<number | null>(null);
  const [rationPercentage, setRationPercentage] = useState<number | null>(null);
  const [plannedTmrQty, setPlannedTmrQty] = useState<number | null>(null);

  // Cache key for ration group (match RationScreen)
  const rationGroupKey = `ration_group_${groupId}_${userId}`;
  // Ingredient/progress cache keys will depend on rationGroupId
  const ingredientsCacheKey = rationGroupId
    ? `ration_ingredients_${rationGroupId}_${userId}`
    : "";
  const progressCacheKey = rationGroupId
    ? `tmr_progress_${rationGroupId}_${userId}`
    : "";

  const [ingredients, setIngredients] = useState<any[]>([]);
  const [loadingIngredients, setLoadingIngredients] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [loadingRationGroup, setLoadingRationGroup] = useState(true);

  // Mix Time Modal state
  const [showMixTimeModal, setShowMixTimeModal] = useState(false);
  const [pendingNext, setPendingNext] = useState(false);

  // Load latest ration group (cache first, then API)
  const loadLatestRation = async () => {
    setLoadingRationGroup(true);
    // Always show cache first if available
    const cached = await getFromCache(rationGroupKey);
    if (
      cached &&
      cached.data &&
      typeof cached.data === "object" &&
      "id" in cached.data
    ) {
      const data = cached.data as {
        id: number;
        rationPercentage?: number;
        plannedTmrQty?: number;
      };
      setRationGroupId(data.id);
      setRationPercentage(data.rationPercentage ?? null);
      setPlannedTmrQty(data.plannedTmrQty ?? null);
    }
    // Fetch from API in background
    try {
      const res = await API.get(`/ration/group/latest/${groupId}/${userId}`);
      if (res.data) {
        setRationGroupId(res.data.id);
        setRationPercentage(res.data.rationPercentage);
        setPlannedTmrQty(res.data.plannedTmrQty);
        await saveToCache(rationGroupKey, { data: res.data });
      }
    } catch {}
    setLoadingRationGroup(false);
  };

  const [currentIndex, setCurrentIndex] = useState(0);
  const [ingredientProgress, setIngredientProgress] = useState<{
    [key: number]: IngredientProgress;
  }>({});
  const [loading, setLoading] = useState(false);

  const [status, setStatus] = useState("");
  const [manualWeight, setManualWeight] = useState("");
  const [showManualInput, setShowManualInput] = useState(false);
  const [addMoreMode, setAddMoreMode] = useState(false);

  // Mix timer states
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [remainingTime, setRemainingTime] = useState(0);
  const [timerComplete, setTimerComplete] = useState(false);

  // WebSocket states
  const [sensorData, setSensorData] = useState<SensorData | null>(null);
  const [isStable, setIsStable] = useState(false);
  const [currentWeight, setCurrentWeight] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Get current weight for the current ingredient
  const getCurrentWeight = () => {
    return ingredientProgress[currentIndex]?.weight || 0;
  };

  // Get current ingredient
  const currentIngredient = ingredients[currentIndex];
  const currentIngredientWeight = getCurrentWeight();
  const plannedQty = Number(currentIngredient?.totalQty ?? 0);
  const remainingQty = Math.max(plannedQty - currentIngredientWeight, 0);
  const accuracy =
    plannedQty > 0 ? (currentIngredientWeight / plannedQty) * 100 : 0;
  const mixTimeMinutes = Number(currentIngredient?.mixTimeMinutes || 0);

  // Format timer display
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // =========================
  // WEBSOCKET CONNECTION
  // =========================
  const connectToEsp = async () => {
    try {
      setStatus("CONNECTING TO SCALE...");
      await DualNetworking.connectToDeviceWifi(ESP_WIFI_SSID, ESP_WIFI_PASS);
      setStatus("WIFI CONNECTED");
      // Wait a bit for WiFi to stabilize
      setTimeout(connectWebSocket, 2000);
    } catch (e) {
      console.error("WiFi connection failed:", e);
      setStatus("WIFI CONNECTION FAILED");
      // Retry WiFi connection after 5 seconds
      reconnectTimeoutRef.current = setTimeout(connectToEsp, 5000);
    }
  };

  const connectWebSocket = () => {
    try {
      setStatus("CONNECTING TO WEBSOCKET...");
      console.log("🔗 Connecting to WebSocket:", ESP_WEBSOCKET_URL);

      wsRef.current = new WebSocket(ESP_WEBSOCKET_URL);

      wsRef.current.onopen = () => {
        console.log("✅ WebSocket connected successfully");
        setStatus("CONNECTED - READING DATA");
        showToast({
          type: "success",
          text1: "Connected",
          text2: "Scale connected for TMR preparation",
        });
      };

      wsRef.current.onmessage = (event) => {
        try {
          console.log("📡 WebSocket raw data:", event.data);
          const data: SensorData = JSON.parse(event.data);

          if (data.type === "sensorData") {
            console.log("✅ Parsed sensor data:", data);
            setSensorData(data);

            // Update weight display
            const weightValue = data.weight || 0;
            setCurrentWeight(weightValue);
            setIsStable(data.weight_stable || false);

            // Update status based on stability and weight
            if (data.weight_stable && weightValue > 0) {
              setStatus("STABLE");
            } else if (weightValue > 0) {
              setStatus("MEASURING...");
            } else {
              setStatus("NO WEIGHT DETECTED");
            }

            // Auto-add weight when stable (only if not in add more mode)
            if (data.weight_stable && weightValue > 0 && !addMoreMode) {
              const newWeight = getCurrentWeight() + weightValue;
              updateIngredientProgress(currentIndex, newWeight);
            }
          }
        } catch (error) {
          console.error("❌ Error parsing WebSocket data:", error);
          console.log("Raw data that failed to parse:", event.data);
          setStatus("DATA PARSE ERROR");
        }
      };

      wsRef.current.onerror = (error) => {
        console.error("❌ WebSocket error:", error);
        setStatus("WEBSOCKET ERROR");
        setIsStable(false);
        showToast({
          type: "error",
          text1: "Connection Error",
          text2: "WebSocket connection failed",
        });
      };

      wsRef.current.onclose = (event) => {
        console.log("🔌 WebSocket closed:", event.code, event.reason);
        setStatus("CONNECTION LOST");
        setIsStable(false);
        setSensorData(null);

        // Auto-reconnect after 3 seconds if not manually disconnected
        if (event.code !== 1000) {
          console.log("🔄 Scheduling reconnection...");
          reconnectTimeoutRef.current = setTimeout(() => {
            console.log("🔄 Attempting WebSocket reconnection...");
            connectWebSocket();
          }, 3000);
        }
      };
    } catch (error) {
      console.error("❌ WebSocket connection error:", error);
      setStatus("CONNECTION FAILED");
      showToast({
        type: "error",
        text1: "Connection Failed",
        text2: "Could not connect to WebSocket",
      });

      // Retry connection after 3 seconds
      reconnectTimeoutRef.current = setTimeout(connectWebSocket, 3000);
    }
  };

  const disconnectWebSocket = () => {
    // Clear any pending reconnection attempts
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    // Close WebSocket connection
    if (wsRef.current) {
      console.log("🔌 Disconnecting WebSocket...");
      wsRef.current.close(1000, "Manual disconnect");
      wsRef.current = null;
    }

    // Reset states
    setStatus("");
    setIsStable(false);
    setSensorData(null);
    setCurrentWeight(0);
  };

  // =========================
  // RECONNECT FUNCTIONS
  // =========================
  const handleReconnect = () => {
    console.log("🔄 Manual reconnect requested");
    disconnectWebSocket();
    setTimeout(connectToEsp, 1000);
  };

  const handleDirectConnect = () => {
    console.log("🔗 Direct WebSocket connection (skip WiFi setup)");
    setStatus("DIRECT WEBSOCKET CONNECTION...");
    disconnectWebSocket();
    setTimeout(connectWebSocket, 1000);
  };

  // Load progress from cache
  const loadProgress = async () => {
    try {
      const cached = await getFromCache(progressCacheKey);
      if (cached?.data && typeof cached.data === "object") {
        const dataObj = cached.data as { [key: string]: IngredientProgress };
        setIngredientProgress({ ...dataObj });
        const incompleteIndex = Object.keys(dataObj).find(
          (key) => !dataObj[parseInt(key)]?.isCompleted,
        );
        if (incompleteIndex) {
          setCurrentIndex(parseInt(incompleteIndex));
        }
      }
    } catch (error) {
      console.error("Failed to load progress:", error);
    }
  };

  // Save progress to cache
  const saveProgress = async () => {
    try {
      await saveToCache(progressCacheKey, ingredientProgress);
    } catch (error) {
      console.error("Failed to save progress:", error);
    }
  };

  // Update ingredient progress
  const updateIngredientProgress = (
    index: number,
    weight: number,
    isCompleted: boolean = false,
    mixLog?: any,
  ) => {
    setIngredientProgress((prev) => {
      const updated = {
        ...prev,
        [index]: {
          index,
          weight,
          isCompleted,
          mixLogs: mixLog
            ? [...(prev[index]?.mixLogs || []), mixLog]
            : prev[index]?.mixLogs || [],
        },
      };
      // Save to cache
      saveToCache(progressCacheKey, updated);
      return updated;
    });
  };

  // Start mix timer
  const startMixTimer = () => {
    if (mixTimeMinutes <= 0) {
      showToast({
        type: "error",
        text1: "No Mix Time Set",
        text2: "Please set mix time for this ingredient in ration setup",
      });
      return;
    }

    setIsTimerRunning(true);
    setTimerComplete(false);
    setRemainingTime(mixTimeMinutes * 60); // Convert minutes to seconds
    setStatus("MIXING - Timer Started");

    // Clear any existing timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    // Start countdown timer
    timerRef.current = setInterval(() => {
      setRemainingTime((prev) => {
        if (prev <= 1) {
          // Timer completed
          setIsTimerRunning(false);
          setTimerComplete(true);
          setStatus("MIXING COMPLETE!");

          showToast({
            type: "success",
            text1: "Mix Time Complete! ⏰",
            text2: `${mixTimeMinutes} minutes mixing finished`,
          });

          if (timerRef.current) {
            clearInterval(timerRef.current);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    showToast({
      type: "info",
      text1: "Mix Timer Started",
      text2: `Mixing for ${mixTimeMinutes} minutes`,
    });
  };

  // Stop mix timer
  const stopMixTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    setIsTimerRunning(false);
    setRemainingTime(0);
    setTimerComplete(false);
    setStatus("Timer Stopped");

    showToast({
      type: "info",
      text1: "Timer Stopped",
      text2: "Mix timer has been stopped",
    });
  };

  // Reset mix timer
  const resetMixTimer = () => {
    stopMixTimer();
    setRemainingTime(mixTimeMinutes * 60);
  };

  // ---------------- INGREDIENT FETCH ----------------
  // Load ingredients for ration group (cache first, then API)
  const fetchIngredients = async () => {
    setLoadingIngredients(true);
    setFetchError(null);
    if (!rationGroupId) {
      setIngredients([]);
      setLoadingIngredients(false);
      return;
    }
    // Try to fetch from cache first
    let latestIngredients: any[] = [];
    try {
      const cached = await getFromCache(ingredientsCacheKey);
      if (cached && Array.isArray(cached.data)) {
        latestIngredients = cached.data;
        setIngredients(latestIngredients);
      }
    } catch (e) {
      // Ignore cache errors
    }
    // Fetch from API in background
    try {
      const res = await API.get(
        `/ration/group/${rationGroupId}/${userId}/ingredients`,
      );
      if (Array.isArray(res.data) && res.data.length > 0) {
        setIngredients(res.data);
        await saveToCache(ingredientsCacheKey, { data: res.data });
      } else if (latestIngredients.length > 0) {
        setIngredients(latestIngredients);
      } else {
        setIngredients([]);
        setFetchError("No ingredients found for this ration group.");
      }
    } catch (err) {
      if (latestIngredients.length > 0) {
        setIngredients(latestIngredients);
      } else {
        setIngredients([]);
        setFetchError("Failed to fetch ingredients. Please try again.");
      }
    } finally {
      setLoadingIngredients(false);
    }
  };

  // Load ration group on mount/focus
  useEffect(() => {
    loadLatestRation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, userId]);

  // When rationGroupId changes, fetch ingredients and progress
  useEffect(() => {
    if (rationGroupId) {
      fetchIngredients();
      loadProgress();
      requestPermissions();
      setTimeout(connectToEsp, 500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rationGroupId]);

  useFocusEffect(
    React.useCallback(() => {
      navigation.setOptions({ title: "Prepare TMR" });
      setIsTimerRunning(false);
      setRemainingTime(0);
      setTimerComplete(false);
      setStatus("");
      setAddMoreMode(false);
      setShowManualInput(false);
      // Cleanup on blur/unmount
      return () => {
        disconnectWebSocket();
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }, []),
  );
  // useEffect(() => {
  //   fetchIngredients();
  //   loadProgress();
  //   requestPermissions();
  //   setTimeout(connectToEsp, 500);
  //   return () => {
  //     disconnectWebSocket();
  //     if (timerRef.current) clearInterval(timerRef.current);
  //   };
  // }, [rationGroupId, userId]);

  // Reset timer when ingredient changes
  // useEffect(() => {
  //   stopMixTimer();
  // }, [currentIndex]);

  // ---------------- ESP ----------------
  const requestPermissions = async () => {
    if (Platform.OS === "android") {
      await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      );
    }
  };

  // ---------------- MANUAL ADD ----------------
  const handleManualWeight = () => {
    const val = Number(manualWeight);
    if (isNaN(val) || val <= 0) {
      showToast({
        type: "error",
        text1: "Invalid Weight",
        text2: "Please enter a valid weight",
      });
      return;
    }

    // If in addMoreMode, add to existing weight. Otherwise, replace the weight entirely
    const newWeight = addMoreMode ? getCurrentWeight() + val : val;
    updateIngredientProgress(currentIndex, newWeight);
    setManualWeight("");
    setShowManualInput(false);
    setAddMoreMode(false);

    showToast({
      type: "success",
      text1: addMoreMode ? "Weight Added" : "Weight Set",
      text2: addMoreMode
        ? `Added ${val} kg to existing weight`
        : `Set weight to ${val} kg`,
    });
  };

  // ---------------- BUTTON ACTIONS ----------------
  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setAddMoreMode(false);
      stopMixTimer();
      setStatus("");
      showToast({
        type: "info",
        text1: "Previous Ingredient",
        text2: "You can modify the weight if needed",
      });
    }
  };

  const handleAddMore = () => {
    setAddMoreMode(true);
    setStatus("ADD MORE MODE - Continue weighing");
    showToast({
      type: "info",
      text1: "Add More Mode",
      text2: "Weight will be added to current amount",
    });
  };

  const handleNext = async () => {
    if (!currentIngredient) {
      console.error(
        "No current ingredient found at index",
        currentIndex,
        ingredients,
      );
      showToast({
        type: "error",
        text1: "Error",
        text2: "No ingredient found. Please check ration setup.",
      });
      return;
    }

    if (currentIngredientWeight <= 0) {
      showToast({
        type: "error",
        text1: "No Weight Added",
        text2: "Please add some weight before proceeding",
      });
      return;
    }

    // If mix time is set, show modal, else proceed
    if (mixTimeMinutes > 0) {
      // Clear any existing timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      setRemainingTime(mixTimeMinutes * 60); // Reset timer for modal
      setTimerComplete(false);
      setShowMixTimeModal(true);
      setPendingNext(true);
      // Start countdown timer for modal
      timerRef.current = setInterval(() => {
        setRemainingTime((prev) => {
          if (prev <= 1) {
            if (timerRef.current) {
              clearInterval(timerRef.current);
            }
            setTimerComplete(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return;
    }
    await completeIngredientAndMoveNext();
  };

  // Complete ingredient, save log, and move to next
  const completeIngredientAndMoveNext = async () => {
    setLoading(true);
    try {
      const mixLogCacheKey = `mix_log_${rationGroupId}_${userId}`;
      const log = {
        id: Date.now(),
        rationGroupId,
        rationIngredientId: currentIngredient.id,
        plannedQty,
        actualQty: currentIngredientWeight,
        accuracyPercent: accuracy,
        userId,
        groupId,
        createdAt: new Date().toISOString(),
        ...(sensorData && {
          temperature: sensorData.temperature,
          humidity: sensorData.humidity,
          pressure: sensorData.pressure,
          sensorTimestamp: sensorData.timestamp,
          weightStable: sensorData.weight_stable,
        }),
      };

      // Save mix log
      let mixLogArray = [];
      const cached = await getFromCache<any[]>(mixLogCacheKey);
      if (Array.isArray(cached?.data)) {
        mixLogArray = [...cached.data, log];
      } else if (cached?.data && typeof cached.data === "object") {
        mixLogArray = [cached.data, log];
      } else {
        mixLogArray = [log];
      }
      await saveToCache(mixLogCacheKey, mixLogArray);

      await mutateWithQueue(
        "/ration/mix-log",
        log,
        "POST",
        log,
        mixLogCacheKey,
      );

      // Mark ingredient as completed
      updateIngredientProgress(
        currentIndex,
        currentIngredientWeight,
        true,
        log,
      );

      // Always save progress after update
      await saveToCache(progressCacheKey, ingredientProgress);

      // Move to next ingredient or complete
      if (currentIndex < ingredients.length - 1) {
        if (!ingredients[currentIndex + 1]) {
          console.error(
            "Next ingredient missing at index",
            currentIndex + 1,
            ingredients,
          );
          showToast({
            type: "error",
            text1: "Error",
            text2: "Next ingredient not found. Please check ration setup.",
          });
          setLoading(false);
          return;
        }
        setCurrentIndex(currentIndex + 1);
        setAddMoreMode(false);
        stopMixTimer();
        setStatus("");
        showToast({
          type: "success",
          text1: "Ingredient Completed",
          text2: `Moving to next ingredient`,
        });
      } else {
        // Last ingredient - feed TMR
        const feedCacheKey = `tmr_feed_${rationGroupId}_${userId}`;
        const feedData = {
          leftoverQty: remainingQty,
          rationGroupId,
          userId,
          groupId,
          fedAt: new Date().toISOString(),
        };
        await saveToCache(feedCacheKey, feedData);

        await mutateWithQueue(
          `/ration/group/${rationGroupId}/feed`,
          { leftoverQty: remainingQty },
          "POST",
          feedData,
          feedCacheKey,
        );

        // Clear progress cache
        await saveToCache(progressCacheKey, {});

        showToast({
          type: "success",
          text1: "TMR Complete!",
          text2: "All ingredients mixed successfully",
        });
        navigation.replace("MixAccuracyScreen", { rationGroupId });
      }
    } catch (error) {
      console.error("Failed to save mix data", error);
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to save mix data",
      });
    } finally {
      setLoading(false);
      setShowMixTimeModal(false);
      setPendingNext(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }
  };

  // ---------------- LOADER ----------------
  if (loadingRationGroup || loadingIngredients) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#10B981" />
        <Text style={styles.loadingText}>
          {loadingRationGroup
            ? "Loading latest ration group..."
            : "Loading ingredients..."}
        </Text>
      </View>
    );
  }

  if (!ingredients.length) {
    return (
      <View style={styles.loader}>
        <Text style={styles.noIngredientsText}>
          {fetchError || "No ingredients found. Please check ration setup."}
        </Text>
      </View>
    );
  }

  // ---------------- UI ----------------
  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* PROGRESS INDICATOR */}
        <View style={styles.progressCard}>
          <Text style={styles.progressText}>
            Ingredient {currentIndex + 1} of {ingredients.length}
          </Text>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                { width: `${(currentIndex / ingredients.length) * 100}%` },
              ]}
            />
          </View>
          <Text style={styles.completedText}>
            {
              Object.values(ingredientProgress).filter((p) => p.isCompleted)
                .length
            }{" "}
            completed
          </Text>
        </View>

        {/* INGREDIENT HEADER */}
        <View style={styles.card}>
          <View style={styles.ingredientHeader}>
            <Text style={styles.ingredientName}>
              {currentIngredient.ingredient.name}
            </Text>
            {ingredientProgress[currentIndex]?.isCompleted && (
              <View style={styles.completedBadge}>
                <Text style={styles.completedBadgeText}>✓ Completed</Text>
              </View>
            )}
          </View>
          <Text style={styles.plannedWeight}>
            Target: {plannedQty.toFixed(2)} kg
          </Text>
          <Text style={styles.mixTimeText}>
            Mix Time: {mixTimeMinutes} minutes
          </Text>
        </View>

        {/* WEIGHT DETAILS */}
        <View style={styles.card}>
          <View style={styles.statusRow}>
            <Text style={styles.statusText}>{status || "READY"}</Text>
            {addMoreMode && (
              <Text style={styles.addModeText}>ADD MORE MODE</Text>
            )}
          </View>

          <View style={styles.weightDisplay}>
            <Text style={styles.weightLabel}>Current Weight</Text>
            <Text style={styles.bigValue}>
              {currentIngredientWeight.toFixed(2)} kg
            </Text>
          </View>

          <View style={styles.weightInfo}>
            <View style={styles.weightInfoItem}>
              <Text style={styles.weightInfoLabel}>Remaining</Text>
              <Text style={styles.weightInfoValue}>
                {remainingQty.toFixed(2)} kg
              </Text>
            </View>
            <View style={styles.weightInfoItem}>
              <Text style={styles.weightInfoLabel}>Accuracy</Text>
              <Text
                style={[
                  styles.weightInfoValue,
                  {
                    color:
                      accuracy >= 95
                        ? "#10B981"
                        : accuracy >= 85
                          ? "#F59E0B"
                          : "#EF4444",
                  },
                ]}
              >
                {accuracy.toFixed(1)}%
              </Text>
            </View>
          </View>

          {/* Manual Weight Controls */}
          <View style={styles.manualControls}>
            <TouchableOpacity
              style={styles.manualBtn}
              onPress={() => setShowManualInput(true)}
            >
              <Text style={styles.manualBtnText}>📝 Manual Entry</Text>
            </TouchableOpacity>

            {/* Mix Timer Button */}
            {/* {!isTimerRunning && !timerComplete && (
              <TouchableOpacity
                style={[
                  styles.timerBtn,
                  mixTimeMinutes <= 0 && styles.disabledTimerBtn,
                ]}
                onPress={startMixTimer}
                disabled={mixTimeMinutes <= 0}
              >
                <Text style={styles.timerBtnText}>⏱️ Start Mix</Text>
              </TouchableOpacity>
            )} */}

            {/* {isTimerRunning && (
              <TouchableOpacity
                style={styles.stopTimerBtn}
                onPress={stopMixTimer}
              >
                <Text style={styles.stopTimerBtnText}>⏹️ Stop Timer</Text>
              </TouchableOpacity>
            )} */}

            {/* {timerComplete && (
              <TouchableOpacity
                style={styles.resetTimerBtn}
                onPress={resetMixTimer}
              >
                <Text style={styles.resetTimerBtnText}>🔄 Reset Timer</Text>
              </TouchableOpacity>
            )} */}
          </View>

          {/* Timer Display */}
          {/* {(isTimerRunning || timerComplete) && (
            <View style={styles.timerDisplay}>
              <Text style={styles.timerLabel}>
                {timerComplete ? "Mix Complete!" : "Mixing Time Remaining"}
              </Text>
              <Text
                style={[
                  styles.timerValue,
                  {
                    color: timerComplete
                      ? "#10B981"
                      : isTimerRunning
                        ? "#F59E0B"
                        : "#6B7280",
                  },
                ]}
              >
                {formatTime(remainingTime)}
              </Text>
              {timerComplete && (
                <Text style={styles.timerCompleteText}>
                  ✅ Ready for next step
                </Text>
              )}
            </View>
          )} */}
        </View>
      </ScrollView>

      {/* ACTION BUTTONS - Fixed at bottom */}
      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={[
            styles.actionBtn,
            styles.previousBtn,
            currentIndex === 0 && styles.disabledBtn,
          ]}
          onPress={handlePrevious}
          disabled={currentIndex === 0}
        >
          <Text style={styles.actionText}>← Previous</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, styles.addMoreBtn]}
          onPress={handleAddMore}
        >
          <Text style={styles.actionText}>+ Add More</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.actionBtn,
            styles.nextBtn,
            loading && styles.disabledBtn,
          ]}
          disabled={loading}
          onPress={handleNext}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Text style={styles.actionText}>
              {currentIndex < ingredients.length - 1 ? "Next →" : "🍽️ Feed TMR"}
            </Text>
          )}
        </TouchableOpacity>
      </View>
      {/* MIX TIME MODAL */}
      <Modal
        visible={showMixTimeModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMixTimeModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Mix Time</Text>
            <Text style={styles.modalSubtitle}>
              Please confirm you have completed mixing for {mixTimeMinutes}{" "}
              minutes before proceeding to the next ingredient.
            </Text>
            {/* Reverse countdown timer display */}
            <View style={{ alignItems: "center", marginBottom: 16 }}>
              {remainingTime > 0 ? (
                <>
                  <Text style={styles.timerLabel}>Mixing Time Remaining</Text>
                  <Text style={[styles.timerValue, { color: "#F59E0B" }]}>
                    {formatTime(remainingTime)}
                  </Text>
                </>
              ) : (
                <Text
                  style={[
                    styles.timerLabel,
                    { color: "#10B981", fontWeight: "bold", fontSize: 18 },
                  ]}
                >
                  Mix Complete!
                </Text>
              )}
            </View>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => {
                  setShowMixTimeModal(false);
                  setPendingNext(false);
                }}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.confirmBtn]}
                onPress={completeIngredientAndMoveNext}
              >
                <Text style={styles.confirmBtnText}>Done Mixing</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        visible={showManualInput}
        transparent
        animationType="slide"
        onRequestClose={() => setShowManualInput(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {addMoreMode ? "Add More Weight" : "Set Weight Manually"}
            </Text>

            <Text style={styles.modalSubtitle}>
              Current: {currentIngredientWeight.toFixed(2)} kg
            </Text>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>
                {addMoreMode ? "Weight to add (kg)" : "New weight (kg)"}
              </Text>
              <TextInput
                style={styles.modalInput}
                placeholder="0.00"
                keyboardType="decimal-pad"
                value={manualWeight}
                onChangeText={setManualWeight}
                onSubmitEditing={handleManualWeight}
                autoFocus
              />
            </View>

            <Text style={[styles.resultPreview, { color: "#000000" }]}>
              {addMoreMode
                ? `New total: ${(currentIngredientWeight + Number(manualWeight || 0)).toFixed(2)} kg`
                : `Weight will be set to: ${Number(manualWeight || 0).toFixed(2)} kg`}
            </Text>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.cancelBtn]}
                onPress={() => {
                  setShowManualInput(false);
                  setManualWeight("");
                }}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtn, styles.confirmBtn]}
                onPress={handleManualWeight}
              >
                <Text style={styles.confirmBtnText}>
                  {addMoreMode ? "Add Weight" : "Set Weight"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ---------------- STYLES ----------------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100, // Add space for fixed buttons
  },
  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#6B7280",
    fontWeight: "600",
  },
  noIngredientsText: {
    fontSize: 18,
    color: "#6B7280",
    textAlign: "center",
  },

  // WebSocket URL display
  urlContainer: {
    backgroundColor: "#ffffff",
    padding: 12,
    borderRadius: 8,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    alignItems: "center",
  },

  urlLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6b7280",
    marginBottom: 4,
  },

  urlText: {
    fontSize: 10,
    fontFamily: "monospace",
    color: "#2563eb",
    fontWeight: "600",
  },

  // Progress Card
  progressCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
  },
  progressText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
    textAlign: "center",
    marginBottom: 8,
  },
  progressBar: {
    height: 8,
    backgroundColor: "#E5E7EB",
    borderRadius: 4,
    marginBottom: 8,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#10B981",
    borderRadius: 4,
  },
  completedText: {
    fontSize: 12,
    color: "#6B7280",
    textAlign: "center",
  },

  // Card Styles
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 20,
    marginBottom: 16,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },

  // Ingredient Header
  ingredientHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  ingredientName: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    flex: 1,
  },
  completedBadge: {
    backgroundColor: "#D1FAE5",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  completedBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#065F46",
  },
  plannedWeight: {
    fontSize: 16,
    fontWeight: "600",
    color: "#6B7280",
  },
  mixTimeText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#9333EA",
    marginTop: 4,
  },

  // Status Row
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  statusText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#10B981",
  },
  addModeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#F59E0B",
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },

  // Weight Display
  weightDisplay: {
    alignItems: "center",
    marginBottom: 20,
  },
  weightLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 4,
  },
  bigValue: {
    fontSize: 48,
    fontWeight: "900",
    color: "#1F2937",
  },

  // Scale Reading Box
  scaleReadingBox: {
    backgroundColor: "#F0F9FF",
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    borderWidth: 2,
    borderColor: "#0EA5E9",
    alignItems: "center",
  },
  scaleReadingLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#0EA5E9",
    marginBottom: 4,
  },
  scaleReadingValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },

  // Weight Info
  weightInfo: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 16,
  },
  weightInfoItem: {
    alignItems: "center",
  },
  weightInfoLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6B7280",
    marginBottom: 4,
  },
  weightInfoValue: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1F2937",
  },

  // Sensor data styles
  sensorBox: {
    backgroundColor: "#F8FAFC",
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  sensorTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },

  sensorGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },

  sensorItem: {
    width: "48%",
    marginBottom: 6,
  },

  sensorLabel: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "500",
    marginBottom: 2,
  },

  sensorValue: {
    fontSize: 12,
    color: "#111827",
    fontWeight: "600",
  },

  // Manual Controls
  manualControls: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    flexWrap: "wrap",
    gap: 8,
  },
  manualBtn: {
    backgroundColor: "#2563EB", // Blue
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    marginHorizontal: 4,
    marginBottom: 8,
  },
  manualBtnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 14,
    letterSpacing: 0.5,
  },

  // Reconnect Button
  reconnectBtn: {
    backgroundColor: "#F3F4F6",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    marginHorizontal: 4,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#16A34A",
  },
  reconnectBtnText: {
    color: "#16A34A",
    fontWeight: "bold",
    fontSize: 14,
    letterSpacing: 0.5,
  },

  // Timer Button Styles
  timerBtn: {
    backgroundColor: "#9333EA", // Purple
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    marginHorizontal: 4,
    marginBottom: 8,
  },
  timerBtnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 14,
    letterSpacing: 0.5,
  },
  disabledTimerBtn: {
    backgroundColor: "#F3F4F6",
    opacity: 0.6,
  },
  stopTimerBtn: {
    backgroundColor: "#DC2626", // Red
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    marginHorizontal: 4,
    marginBottom: 8,
  },
  stopTimerBtnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 14,
    letterSpacing: 0.5,
  },
  resetTimerBtn: {
    backgroundColor: "#16A34A", // Green
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    marginHorizontal: 4,
    marginBottom: 8,
  },
  resetTimerBtnText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 14,
    letterSpacing: 0.5,
  },

  // Status box styles
  statusBox: {
    padding: 10,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 12,
  },

  statusConnected: {
    backgroundColor: "#DCFCE7",
    borderColor: "#16A34A",
    borderWidth: 1,
  },

  statusError: {
    backgroundColor: "#FEE2E2",
    borderColor: "#DC2626",
    borderWidth: 1,
  },

  statusConnecting: {
    backgroundColor: "#FEF3C7",
    borderColor: "#F59E0B",
    borderWidth: 1,
  },

  // Timer Display
  timerDisplay: {
    alignItems: "center",
    marginTop: 20,
    padding: 16,
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  timerLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
    marginBottom: 8,
  },
  timerValue: {
    fontSize: 36,
    fontWeight: "900",
    marginBottom: 8,
  },
  timerCompleteText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#10B981",
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCard: {
    width: "90%",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 24,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1F2937",
    textAlign: "center",
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 20,
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  modalInput: {
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    padding: 16,
    fontSize: 18,
    backgroundColor: "#F9FAFB",
    textAlign: "center",
  },
  resultPreview: {
    fontSize: 16,
    fontWeight: "700",
    color: "#10B981",
    textAlign: "center",
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginHorizontal: 8,
  },
  cancelBtn: {
    backgroundColor: "#F3F4F6",
    borderWidth: 1,
    borderColor: "#D1D5DB",
  },
  cancelBtnText: {
    color: "#6B7280",
    fontWeight: "700",
    fontSize: 16,
  },
  confirmBtn: {
    backgroundColor: "#10B981",
  },
  confirmBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 16,
  },

  // Action Buttons - Fixed at bottom
  actionButtons: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: 24, // Extra padding for safe area
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginHorizontal: 4,
    elevation: 2,
  },
  previousBtn: {
    backgroundColor: "#6B7280", // Gray
  },
  addMoreBtn: {
    backgroundColor: "#F59E0B", // Orange
  },
  nextBtn: {
    backgroundColor: "#10B981", // Green
  },
  disabledBtn: {
    backgroundColor: "#D1D5DB",
    opacity: 0.5,
  },
  actionText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "bold",
    letterSpacing: 0.5,
  },
});
