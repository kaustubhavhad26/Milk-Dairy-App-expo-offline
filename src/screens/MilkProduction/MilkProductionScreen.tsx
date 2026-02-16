import { API } from "@/src/api/api";
import { useDataWithCache } from "@/src/hooks/useDataWithCache";
import { getFromCache, saveToCache } from "@/src/utils/cacheManager";
import { showToast } from "@/src/utils/toastUtil";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  NativeModules,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { mutateWithQueue } from "../../api/dataService";
import InputField from "../../components/InputField";
import { useAuth } from "../../context/AuthContext";
import { useIsOffline } from "../../hooks/useIsOffline";

const { DualNetworking } = NativeModules;

const SCREEN_NAME = "MilkProductionScreen";

// =========================
// ESP CONFIG - FIXED: Updated IP and WebSocket
// =========================
const ESP_WIFI_SSID = "EDMILK";
const ESP_WIFI_PASS = "12345678";
const ESP_WEBSOCKET_URL = "ws://192.168.80.1:81/"; // Changed to correct IP

// Milk density constant
const MILK_DENSITY = 1.03;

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

export default function MilkProductionScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { groupId, userId, shift, animalNumber } = route.params;
  const { user } = useAuth();
  const isOffline = useIsOffline();

  // Component state management
  const [isMounted, setIsMounted] = useState(true);
  const [milkKg, setMilkKg] = useState("0");
  const [milkLit, setMilkLit] = useState("0");
  const [useLoadCell, setUseLoadCell] = useState(true); // Default to Load Cell
  const [isStable, setIsStable] = useState(false);
  const [status, setStatus] = useState("");
  const [sensorData, setSensorData] = useState<SensorData | null>(null);
  const [saving, setSaving] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  console.log(`🥛 ${SCREEN_NAME} initialized:`, {
    groupId,
    userId,
    shift,
    animalNumber,
    isOffline,
    useLoadCell,
  });

  // ENHANCED: Use consistent cache keys pattern
  const cacheKey = `milk_${groupId}_${userId}_${animalNumber}_${shift}`;
  const endpoint = `/milk?groupId=${groupId}&userId=${userId}&animalNumber=${animalNumber}&shift=${shift}`;

  // ENHANCED: Better error handling with proper logging
  const { data: cachedMilk, refetch: refetchMilk } = useDataWithCache<any[]>(
    endpoint,
    {
      cacheKey,
      autoFetch: false,
      onError: (err) => {
        console.error(`❌ ${SCREEN_NAME} - Data fetch error:`, err);
        if (isMounted) {
          showToast({
            type: "error",
            text1: "Error",
            text2: "Failed to load milk production data",
          });
        }
      },
    },
  );

  const kgToLitres = (kg: number) => Number((kg / MILK_DENSITY).toFixed(2));

  // Cleanup on unmount to prevent memory leaks
  useEffect(() => {
    setIsMounted(true);
    return () => {
      console.log(`🧹 ${SCREEN_NAME} - Cleanup on unmount`);
      disconnectWebSocket();
      setIsMounted(false);
    };
  }, []);

  // ENHANCED: Focus effect for cache-first loading
  const handleFocusRefetch = useCallback(async () => {
    if (!isMounted) return;

    console.log(`🔄 ${SCREEN_NAME} - Focus effect triggered`);

    // Try cache-first approach
    try {
      const cachedData = await getFromCache(cacheKey);
      if (cachedData && cachedData.data) {
        console.log(`📂 ${SCREEN_NAME} - Using cached milk data`);
        return;
      }
    } catch (cacheError) {
      console.warn(`⚠️ ${SCREEN_NAME} - Cache read failed:`, cacheError);
    }

    // If no cache or online, refetch
    if (!isOffline) {
      await refetchMilk();
    }
  }, [refetchMilk, isMounted, isOffline, cacheKey]);

  useFocusEffect(
    React.useCallback(() => {
      handleFocusRefetch();
    }, [handleFocusRefetch]),
  );

  // =========================
  // WEBSOCKET CONNECTION
  // =========================
  useEffect(() => {
    if (!useLoadCell) {
      disconnectWebSocket();
      return;
    }

    const init = async () => {
      await requestPermissions();
      // Give a small delay for permissions to settle
      setTimeout(connectToEsp, 1000);
    };
    init();
    return () => {
      disconnectWebSocket();
    };
  }, [useLoadCell]);

  const requestPermissions = async () => {
    if (Platform.OS === "android") {
      try {
        await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          {
            title: "Location Permission",
            message: "App needs location permission to scan for WiFi networks.",
            buttonNeutral: "Ask Me Later",
            buttonNegative: "Cancel",
            buttonPositive: "OK",
          },
        );
      } catch (err) {
        console.warn(`⚠️ ${SCREEN_NAME} - Permission request failed:`, err);
      }
    }
  };

  const connectToEsp = async () => {
    if (!isMounted) return;

    try {
      console.log(`🔗 ${SCREEN_NAME} - Connecting to ESP WiFi...`);
      setStatus("CONNECTING TO SCALE...");
      await DualNetworking.connectToDeviceWifi(ESP_WIFI_SSID, ESP_WIFI_PASS);
      if (isMounted) {
        setStatus("WIFI CONNECTED");
        console.log(`✅ ${SCREEN_NAME} - WiFi connected successfully`);
        // Wait a bit for WiFi to stabilize
        setTimeout(connectWebSocket, 2000);
      }
    } catch (e) {
      console.error(`❌ ${SCREEN_NAME} - WiFi connection failed:`, e);
      if (isMounted) {
        setStatus("WIFI CONNECTION FAILED");
        // Retry WiFi connection after 5 seconds
        reconnectTimeoutRef.current = setTimeout(connectToEsp, 5000);
      }
    }
  };

  const connectWebSocket = () => {
    if (!isMounted) return;

    try {
      setStatus("CONNECTING TO WEBSOCKET...");
      console.log(
        `🔗 ${SCREEN_NAME} - Connecting to WebSocket:`,
        ESP_WEBSOCKET_URL,
      );

      wsRef.current = new WebSocket(ESP_WEBSOCKET_URL);

      wsRef.current.onopen = () => {
        console.log(`✅ ${SCREEN_NAME} - WebSocket connected successfully`);
        if (isMounted) {
          setStatus("CONNECTED - READING DATA");
          showToast({
            type: "success",
            text1: "Connected",
            text2: "WebSocket connected to scale",
          });
        }
      };

      wsRef.current.onmessage = (event) => {
        if (!isMounted) return;

        try {
          console.log(`📡 ${SCREEN_NAME} - WebSocket raw data:`, event.data);
          const data: SensorData = JSON.parse(event.data);

          if (data.type === "sensorData") {
            console.log(`✅ ${SCREEN_NAME} - Parsed sensor data:`, data);
            setSensorData(data);

            // Update weight display and convert to litres
            const weightValue = data.weight || 0;
            const litresValue = kgToLitres(weightValue);

            setMilkKg(weightValue.toFixed(2));
            setMilkLit(litresValue.toFixed(2));
            setIsStable(data.weight_stable || false);

            // Update status based on stability and weight
            if (data.weight_stable && weightValue > 0) {
              setStatus("STABLE");
            } else if (weightValue > 0) {
              setStatus("MEASURING...");
            } else {
              setStatus("NO WEIGHT DETECTED");
            }
          }
        } catch (error) {
          console.error(
            `❌ ${SCREEN_NAME} - Error parsing WebSocket data:`,
            error,
          );
          console.log("Raw data that failed to parse:", event.data);
          if (isMounted) {
            setStatus("DATA PARSE ERROR");
          }
        }
      };

      wsRef.current.onerror = (error) => {
        console.error(`❌ ${SCREEN_NAME} - WebSocket error:`, error);
        if (isMounted) {
          setStatus("WEBSOCKET ERROR");
          setIsStable(false);
          showToast({
            type: "error",
            text1: "Connection Error",
            text2: "WebSocket connection failed",
          });
        }
      };

      wsRef.current.onclose = (event) => {
        console.log(
          `🔌 ${SCREEN_NAME} - WebSocket closed:`,
          event.code,
          event.reason,
        );
        if (isMounted) {
          setStatus("CONNECTION LOST");
          setIsStable(false);
          setSensorData(null);

          // Auto-reconnect after 3 seconds if not manually disconnected
          if (useLoadCell && event.code !== 1000) {
            console.log(`🔄 ${SCREEN_NAME} - Scheduling reconnection...`);
            reconnectTimeoutRef.current = setTimeout(() => {
              console.log(
                `🔄 ${SCREEN_NAME} - Attempting WebSocket reconnection...`,
              );
              connectWebSocket();
            }, 3000);
          }
        }
      };
    } catch (error) {
      console.error(`❌ ${SCREEN_NAME} - WebSocket connection error:`, error);
      if (isMounted) {
        setStatus("CONNECTION FAILED");
        showToast({
          type: "error",
          text1: "Connection Failed",
          text2: "Could not connect to WebSocket",
        });

        // Retry connection after 3 seconds
        if (useLoadCell) {
          reconnectTimeoutRef.current = setTimeout(connectWebSocket, 3000);
        }
      }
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
      console.log(`🔌 ${SCREEN_NAME} - Disconnecting WebSocket...`);
      wsRef.current.close(1000, "Manual disconnect");
      wsRef.current = null;
    }

    // Reset states
    if (isMounted) {
      setStatus("");
      setIsStable(false);
      setSensorData(null);
    }
  };

  // =========================
  // RECONNECT FUNCTIONS
  // =========================
  const handleReconnect = () => {
    if (!isMounted) return;
    console.log(`🔄 ${SCREEN_NAME} - Manual reconnect requested`);
    disconnectWebSocket();
    setTimeout(connectToEsp, 1000);
  };

  const handleDirectConnect = () => {
    if (!isMounted) return;
    console.log(
      `🔗 ${SCREEN_NAME} - Direct WebSocket connection (skip WiFi setup)`,
    );
    setStatus("DIRECT WEBSOCKET CONNECTION...");
    disconnectWebSocket();
    setTimeout(connectWebSocket, 1000);
  };

  // ENHANCED: Form validation with better error messages
  const validateForm = (): boolean => {
    if (useLoadCell && !isStable) {
      showToast({
        type: "error",
        text1: "Wait for Stability",
        text2: "Please wait until weight reading is stable",
      });
      return false;
    }

    const litres = Number(milkLit);
    if (litres <= 0 || isNaN(litres)) {
      showToast({
        type: "error",
        text1: "Invalid Quantity",
        text2: "Please enter a valid milk quantity greater than 0",
      });
      return false;
    }

    if (litres > 100) {
      showToast({
        type: "error",
        text1: "Quantity Too High",
        text2: "Milk quantity seems unusually high. Please verify.",
      });
      return false;
    }

    return true;
  };

  // =========================
  // ENHANCED SAVE MILK FUNCTION
  // =========================
  const saveMilk = async () => {
    if (!isMounted || saving) return;

    if (!user?.id) {
      showToast({
        type: "error",
        text1: "Authentication Error",
        text2: "You must be logged in to save milk production data",
      });
      return;
    }

    if (!validateForm()) {
      return;
    }

    setSaving(true);
    console.log(`💾 ${SCREEN_NAME} - Starting save milk operation`);

    try {
      const litres = Number(milkLit);
      const today = new Date().toISOString().split("T")[0];

      // ENHANCED: Create optimistic data with proper structure
      const optimisticId = `temp_milk_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const timestamp = new Date().toISOString();

      const milkData = {
        id: isOffline ? optimisticId : Date.now(),
        groupId: Number(groupId),
        milkLit: Number(litres.toFixed(2)),
        shift: shift,
        animalNumber: String(animalNumber),
        userId: Number(userId),
        date: timestamp,
        createdAt: timestamp,
        _isPending: isOffline,
        _optimisticId: isOffline ? optimisticId : undefined,
        _addedAt: Date.now(),
        // Include sensor data if available from load cell
        ...(sensorData &&
          useLoadCell && {
            milkKg: Number(milkKg),
            temperature: sensorData.temperature,
            humidity: sensorData.humidity,
            pressure: sensorData.pressure,
            sensorTimestamp: sensorData.timestamp,
            weightStable: sensorData.weight_stable,
          }),
      };

      const payload = {
        groupId: Number(groupId),
        milkLit: Number(litres.toFixed(2)),
        shift: shift,
        animalNumber: String(animalNumber),
        userId: Number(userId),
        // Include sensor data if available from load cell
        ...(sensorData &&
          useLoadCell && {
            milkKg: Number(milkKg),
            temperature: sensorData.temperature,
            humidity: sensorData.humidity,
            pressure: sensorData.pressure,
            sensorTimestamp: sensorData.timestamp,
            weightStable: sensorData.weight_stable,
          }),
      };

      let existingRecord = null;
      let isUpdate = false;

      // ENHANCED: Check for existing records with better error handling
      if (!isOffline) {
        try {
          console.log(
            `🔍 ${SCREEN_NAME} - Checking for existing online milk record...`,
          );
          const onlineCheck = await API.get(`/milk/check`, {
            params: {
              userId: Number(userId),
              animalNumber: String(animalNumber),
              shift: shift,
              date: today,
            },
          });

          if (onlineCheck.data && onlineCheck.data.exists) {
            existingRecord = onlineCheck.data.record;
            isUpdate = true;
            console.log(
              `✅ ${SCREEN_NAME} - Found existing online milk record:`,
              existingRecord,
            );
          }
        } catch (onlineError) {
          console.log(
            `⚠️ ${SCREEN_NAME} - Online milk check failed (likely offline):`,
            (onlineError as any)?.message,
          );
          // Continue to offline check
        }
      }

      // Check cached data if no online record found
      if (!existingRecord) {
        console.log(
          `🔍 ${SCREEN_NAME} - Checking cached data for existing milk record...`,
        );
        const cached = await getFromCache<any[]>(cacheKey);

        if (cached?.data && Array.isArray(cached.data)) {
          const existingCachedRecord = cached.data.find(
            (record: any) =>
              record.animalNumber === String(animalNumber) &&
              record.shift === shift &&
              record.date?.split("T")[0] === today,
          );

          if (existingCachedRecord) {
            existingRecord = existingCachedRecord;
            isUpdate = true;
            console.log(
              `✅ ${SCREEN_NAME} - Found existing cached milk record:`,
              existingRecord,
            );
          }
        }
      }

      // Update the milk data if it's an update
      if (isUpdate && existingRecord) {
        milkData.id = existingRecord.id;
        milkData.createdAt = existingRecord.createdAt;
        milkData.date = existingRecord.date;
        milkData._isPending = isOffline; // Mark as pending if offline
      }

      console.log(
        `${isUpdate ? "🔄 Updating" : "➕ Creating"} ${SCREEN_NAME} - milk record:`,
        milkData,
      );

      // ENHANCED: Update cache optimistically
      const cached = await getFromCache<any[]>(cacheKey);
      let updatedCache;

      if (cached?.data && Array.isArray(cached.data)) {
        if (isUpdate) {
          // Update existing record in cache
          updatedCache = cached.data.map((record: any) =>
            record.animalNumber === String(animalNumber) &&
            record.shift === shift &&
            record.date?.split("T")[0] === today
              ? { ...record, ...milkData }
              : record,
          );
          console.log(
            `✅ ${SCREEN_NAME} - Updated existing milk record in cache`,
          );
        } else {
          // Add new record to cache
          updatedCache = [...cached.data, milkData];
          console.log(`✅ ${SCREEN_NAME} - Added new milk record to cache`);
        }
      } else {
        // No cached data, create new array
        updatedCache = [milkData];
        console.log(`✅ ${SCREEN_NAME} - Created new milk cache with record`);
      }

      await saveToCache(cacheKey, { data: updatedCache });

      // ENHANCED: Use unified mutateWithQueue approach
      let response;
      if (isUpdate && existingRecord?.id) {
        // Use PUT for updates with existing ID
        response = await mutateWithQueue(
          `/milk/${existingRecord.id}`,
          payload,
          "PUT",
          milkData, // Provide optimistic data for immediate UI update
          cacheKey,
        );
      } else {
        // Use POST for new records (backend will handle upsert)
        response = await mutateWithQueue(
          "/milk",
          payload,
          "POST",
          milkData, // Provide optimistic data for immediate UI update
          cacheKey,
        );
      }

      console.log(`✅ ${SCREEN_NAME} - Backend milk response:`, response);

      if (isMounted) {
        // ENHANCED: Context-aware success message
        const actionType = isUpdate ? "Updated" : "Saved";
        const backgroundInfo = existingRecord?.id
          ? "(found existing)"
          : "(new entry)";
        const sensorInfo = useLoadCell && sensorData ? " with sensor data" : "";
        const offlineInfo = isOffline ? " offline" : "";

        showToast({
          type: "success",
          text1: isOffline ? "Saved Offline" : "Success",
          text2: `${actionType} milk${offlineInfo} for ${shift} shift ${backgroundInfo}${sensorInfo}`,
        });

        // Reset form
        setMilkKg("0");
        setMilkLit("0");
        setIsStable(false);
        setSensorData(null);

        // Refetch data and navigate back
        await refetchMilk();
        navigation.goBack();
      }
    } catch (error: any) {
      console.error(`❌ ${SCREEN_NAME} - Save milk failed:`, error);

      if (isMounted) {
        const errorMessage =
          error.response?.data?.message ||
          error.message ||
          "Failed to save milk production data";

        showToast({
          type: "error",
          text1: isOffline ? "Offline Save Failed" : "Save Failed",
          text2: errorMessage,
        });
      }
    } finally {
      if (isMounted) {
        setSaving(false);
      }
    }
  };

  // =========================
  // NAV TITLE & CLEANUP
  // =========================
  useEffect(() => {
    if (isMounted) {
      const title = isOffline
        ? `${shift}: Animal #${animalNumber} (Offline)`
        : `${shift}: Animal #${animalNumber}`;
      navigation.setOptions({ title });
    }
    return () => {
      disconnectWebSocket();
    };
  }, [animalNumber, navigation, shift, isOffline, isMounted]);

  // ENHANCED: Better user validation
  if (!user?.id) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <Text style={styles.errorText}>
          ⚠️ You must be logged in to save milk production data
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

  // =========================
  // UI
  // =========================
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "android" ? "padding" : "padding"}
    >
      <View style={styles.container}>
        {/* ENHANCED: Info card for better context */}
        <View style={styles.infoCard}>
          {isOffline && (
            <Text style={styles.offlineInfoText}>
              Offline: Data will be saved locally and synced when connection is
              restored
            </Text>
          )}
        </View>

        {/* ENHANCED: Switch button with better feedback */}
        <TouchableOpacity
          onPress={() => {
            setUseLoadCell(!useLoadCell);
            setMilkKg("0");
            setMilkLit("0");
            setIsStable(false);
            setSensorData(null);
            console.log(
              ` ${SCREEN_NAME} - Switched to ${!useLoadCell ? "Load Cell" : "Manual"} mode`,
            );
          }}
          style={styles.switchBtn}
          disabled={saving}
        >
          <Text style={styles.switchBtnText}>
            {useLoadCell ? "Switch to Manual Entry" : "Switch to Load Cell"}
          </Text>
        </TouchableOpacity>

        {/* LOAD CELL MODE (DEFAULT) - WebSocket */}
        {useLoadCell ? (
          <View style={styles.box}>
            <Text style={styles.label}>Load Cell Reading (WebSocket)</Text>

            <View style={styles.displayBox}>
              <Text style={styles.displayText}>{milkKg} kg</Text>
              <Text style={styles.litreText}>{milkLit} litres</Text>
            </View>

            {/* ENHANCED: Connection Status with better visual feedback */}
            <View
              style={[
                styles.statusBox,
                status.includes("CONNECTED") || status.includes("STABLE")
                  ? styles.statusConnected
                  : status.includes("ERROR") || status.includes("FAILED")
                    ? styles.statusError
                    : styles.statusConnecting,
              ]}
            >
              <Text style={styles.statusText}>
                {status || "Initializing connection..."}
              </Text>
            </View>

            {/* Connection Control Buttons */}
            <View style={styles.connectionButtons}>
              <TouchableOpacity
                style={[styles.connectionBtn, styles.reconnectBtn]}
                onPress={handleReconnect}
                disabled={saving}
              >
                <Text style={styles.connectionBtnText}>🔄 RECONNECT</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          /* ENHANCED: Manual Mode with better UX */
          <View style={styles.box}>
            <Text style={styles.label}>Manual Milk Entry:</Text>

            <InputField
              label="Enter Milk (Litres)"
              value={milkLit}
              onChangeText={setMilkLit}
              keyboardType="decimal-pad"
              placeholder="Enter milk quantity in litres"
              editable={!saving}
              maxLength={10}
            />

            {milkLit && Number(milkLit) > 0 && (
              <View style={styles.milkPreview}>
                <Text style={styles.milkPreviewText}>
                  Milk Production: {milkLit} litres
                </Text>
                <Text style={styles.milkPreviewKg}>
                  Equivalent Weight: ~
                  {(Number(milkLit) * MILK_DENSITY).toFixed(2)} kg
                </Text>
              </View>
            )}
          </View>
        )}

        {/* ENHANCED: Save button with better states and feedback */}
        <TouchableOpacity
          onPress={saveMilk}
          style={[
            styles.saveBtn,
            (Number(milkLit) <= 0 || saving || (useLoadCell && !isStable)) &&
              styles.disabled,
          ]}
          disabled={
            Number(milkLit) <= 0 || saving || (useLoadCell && !isStable)
          }
        >
          {saving ? (
            <View style={styles.savingContent}>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.savingText}>
                {isOffline ? "Saving Offline..." : "Saving..."}
              </Text>
            </View>
          ) : (
            <Text style={styles.saveBtnText}>
              {useLoadCell && sensorData
                ? isOffline
                  ? "Save with Sensor Data (Offline)"
                  : "Save with Sensor Data"
                : isOffline
                  ? "Save Offline"
                  : "Save Milk Production"}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// =========================
// ENHANCED STYLES
// =========================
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
    fontSize: 18,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },

  infoSubtitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#6B7280",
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

  switchBtn: {
    backgroundColor: "#0EA5E9",
    padding: 14,
    borderRadius: 12,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  switchBtnText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "700",
    fontSize: 16,
  },

  box: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },

  label: {
    fontSize: 18,
    fontWeight: "600",
    marginBottom: 15,
    color: "#374151",
  },

  displayBox: {
    padding: 25,
    backgroundColor: "#E5E7EB",
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 20,
  },

  displayText: {
    fontSize: 42,
    fontWeight: "700",
    color: "#111827",
  },

  litreText: {
    fontSize: 28,
    fontWeight: "600",
    marginTop: 10,
    color: "#111827",
  },

  hintText: {
    fontSize: 16,
    fontWeight: "600",
    marginTop: 8,
  },

  stableText: {
    color: "#059669",
  },

  connectingText: {
    color: "#F59E0B",
  },

  milkPreview: {
    marginTop: 15,
    padding: 12,
    backgroundColor: "#EFF6FF",
    borderRadius: 8,
    borderColor: "#DBEAFE",
    borderWidth: 1,
  },

  milkPreviewText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1E40AF",
    textAlign: "center",
  },

  milkPreviewKg: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginTop: 4,
  },

  // ENHANCED: Sensor data styles
  sensorBox: {
    backgroundColor: "#F8FAFC",
    padding: 16,
    borderRadius: 12,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  sensorTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 12,
  },

  sensorGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },

  sensorCard: {
    flex: 1,
    minWidth: 90,
    padding: 10,
    backgroundColor: "#fff",
    borderRadius: 8,
    alignItems: "center",
    borderColor: "#E5E7EB",
    borderWidth: 1,
  },

  sensorLabel: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "500",
    textAlign: "center",
    marginBottom: 4,
  },

  sensorValue: {
    fontSize: 14,
    color: "#111827",
    fontWeight: "600",
    textAlign: "center",
  },

  sensorStatus: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
  },

  sensorStatusLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },

  sensorStatusRow: {
    flexDirection: "row",
    gap: 15,
    marginBottom: 8,
  },

  sensorStatusItem: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
  },

  lastUpdated: {
    fontSize: 12,
    color: "#9CA3AF",
    fontStyle: "italic",
  },

  // Status box styles
  statusBox: {
    padding: 12,
    borderRadius: 8,
    alignItems: "center",
    marginBottom: 15,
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

  statusText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#374151",
  },

  // Connection control buttons
  connectionButtons: {
    flexDirection: "row",
    gap: 10,
  },

  connectionBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
  },

  reconnectBtn: {
    backgroundColor: "#059669",
  },

  directBtn: {
    backgroundColor: "#7c3aed",
  },

  connectionBtnText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },

  saveBtn: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },

  savingContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  savingText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },

  saveBtnText: {
    textAlign: "center",
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },

  disabled: {
    opacity: 0.6,
  },
});
