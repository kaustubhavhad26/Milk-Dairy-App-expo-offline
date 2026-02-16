import { showToast } from "@/src/utils/toastUtil";
import React, { useEffect, useRef, useState } from "react";
import {
  NativeModules,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const { DualNetworking } = NativeModules;

// ESP CONFIG - FIXED: Updated IP address to match browser output
const ESP_WIFI_SSID = "EDMILK";
const ESP_WIFI_PASS = "12345678";
const ESP_WEBSOCKET_URL = "ws://192.168.80.1:81/"; // Changed from 192.168.4.1 to 192.168.80.1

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

export default function WeightDisplayScreen() {
  const [weight, setWeight] = useState(0);
  const [stable, setStable] = useState(false);
  const [status, setStatus] = useState("INITIALIZING");
  const [sensorData, setSensorData] = useState<SensorData | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  /* =============================
     WEBSOCKET CONNECTION SETUP
     ============================= */
  useEffect(() => {
    const init = async () => {
      await requestPermissions();
      // Give a small delay for permissions to settle
      setTimeout(connectToEsp, 1000);
    };
    init();

    // Cleanup on unmount
    return () => {
      disconnectWebSocket();
    };
  }, []);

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
        console.warn(err);
      }
    }
  };

  const connectToEsp = async () => {
    try {
      setStatus("CONNECTING TO SCALE...");
      // FIXED: Connect to the correct WiFi network IP
      await DualNetworking.connectToDeviceWifi(ESP_WIFI_SSID, ESP_WIFI_PASS);
      setStatus("WIFI CONNECTED");
      // Wait a bit for WiFi to stabilize
      setTimeout(connectWebSocket, 2000);
    } catch (e: any) {
      console.error("WiFi connection failed:", e);
      setStatus("WIFI CONNECTION FAILED");
      // Retry WiFi connection after 5 seconds
      reconnectTimeoutRef.current = setTimeout(connectToEsp, 5000);
    }
  };

  const connectWebSocket = () => {
    try {
      setStatus("CONNECTING TO WEBSOCKET...");
      console.log("Connecting to WebSocket:", ESP_WEBSOCKET_URL);

      wsRef.current = new WebSocket(ESP_WEBSOCKET_URL);

      wsRef.current.onopen = () => {
        console.log("✅ WebSocket connected successfully");
        setStatus("CONNECTED - READING DATA");
        showToast({
          type: "success",
          text1: "Connected",
          text2: "WebSocket connected to scale",
        });
      };

      wsRef.current.onmessage = (event) => {
        try {
          console.log("📡 WebSocket raw data:", event.data);
          const data: SensorData = JSON.parse(event.data);

          // FIXED: Handle the exact data structure from your ESP32
          if (data.type === "sensorData") {
            console.log("✅ Parsed sensor data:", data);
            setSensorData(data);

            // Update weight display
            const weightValue = data.weight || 0;
            setWeight(weightValue);
            setStable(data.weight_stable || false);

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
          console.error("❌ Error parsing WebSocket data:", error);
          console.log("Raw data that failed to parse:", event.data);
          setStatus("DATA PARSE ERROR");
        }
      };

      wsRef.current.onerror = (error) => {
        console.error("❌ WebSocket error:", error);
        setStatus("WEBSOCKET ERROR");
        setStable(false);
        showToast({
          type: "error",
          text1: "Connection Error",
          text2: "WebSocket connection failed",
        });
      };

      wsRef.current.onclose = (event) => {
        console.log("🔌 WebSocket closed:", event.code, event.reason);
        setStatus("CONNECTION LOST");
        setStable(false);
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
    setStatus("DISCONNECTED");
    setStable(false);
    setSensorData(null);
    setWeight(0);
  };

  /* =============================
     TARE FUNCTION
     ============================= */
  const handleTare = async () => {
    showToast({ type: "info", text1: "Tare", text2: "Tare handled on device" });
  };

  /* =============================
     RECONNECT FUNCTION
     ============================= */
  const handleReconnect = () => {
    console.log("🔄 Manual reconnect requested");
    disconnectWebSocket();
    setTimeout(connectToEsp, 1000);
  };

  /* =============================
     DIRECT WEBSOCKET CONNECT (Skip WiFi)
     ============================= */
  const handleDirectConnect = () => {
    console.log("🔗 Direct WebSocket connection (skip WiFi setup)");
    setStatus("DIRECT WEBSOCKET CONNECTION...");
    disconnectWebSocket();
    setTimeout(connectWebSocket, 1000);
  };

  /* =============================
     UI
     ============================= */
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Weight Display (WebSocket)</Text>

      {/* Connection URL Display */}
      {/* <View style={styles.urlContainer}>
        <Text style={styles.urlLabel}>WebSocket URL:</Text>
        <Text style={styles.urlText}>{ESP_WEBSOCKET_URL}</Text>
      </View> */}

      {/* Main Weight Display */}
      <View style={styles.weightContainer}>
        <Text style={styles.weight}>{weight.toFixed(2)} kg</Text>
        <Text
          style={[styles.status, { color: stable ? "#16a34a" : "#dc2626" }]}
        >
          {stable ? "✅ STABLE" : status}
        </Text>
      </View>

      {/* Sensor Data Display */}
      {/* {sensorData && (
        <View style={styles.sensorContainer}>
          <Text style={styles.sensorTitle}>Environmental Data:</Text>

          <View style={styles.sensorGrid}>
            <View style={styles.sensorItem}>
              <Text style={styles.sensorLabel}>Temperature</Text>
              <Text style={styles.sensorValue}>
                {sensorData.temperature?.toFixed(1)}°C
              </Text>
            </View>

            <View style={styles.sensorItem}>
              <Text style={styles.sensorLabel}>Humidity</Text>
              <Text style={styles.sensorValue}>
                {sensorData.humidity?.toFixed(1)}%
              </Text>
            </View>

            <View style={styles.sensorItem}>
              <Text style={styles.sensorLabel}>Pressure</Text>
              <Text style={styles.sensorValue}>
                {sensorData.pressure?.toFixed(1)} hPa
              </Text>
            </View>

            <View style={styles.sensorItem}>
              <Text style={styles.sensorLabel}>Sensors</Text>
              <Text style={styles.sensorValue}>
                AHT20: {sensorData.aht20_ok ? "✅" : "❌"}
                {"\n"}
                BMP280: {sensorData.bmp280_ok ? "✅" : "❌"}
              </Text>
            </View>
          </View>
        </View>
      )} */}

      {/* Connection Status */}
      <View
        style={[
          styles.statusContainer,
          status.includes("CONNECTED") || status.includes("STABLE")
            ? styles.statusConnected
            : status.includes("ERROR") || status.includes("FAILED")
              ? styles.statusError
              : styles.statusConnecting,
        ]}
      >
        <Text style={styles.statusText}>{status}</Text>
      </View>

      {/* Action Buttons */}
      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={[
            styles.button,
            styles.tareButton,
            !stable && { opacity: 0.5 },
          ]}
          onPress={handleTare}
          disabled={!stable}
        >
          <Text style={styles.buttonText}>TARE</Text>
        </TouchableOpacity>

        {/* <TouchableOpacity
          style={[styles.button, styles.reconnectButton]}
          onPress={handleReconnect}
        >
          <Text style={styles.buttonText}>RECONNECT</Text>
        </TouchableOpacity> */}
      </View>

      {/* Additional Connection Options */}
      {/* <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={[styles.button, styles.directButton]}
          onPress={handleDirectConnect}
        >
          <Text style={styles.buttonText}>DIRECT CONNECT</Text>
        </TouchableOpacity>
      </View> */}

      {/* Timestamp */}
      {/* {sensorData && (
        <Text style={styles.timestamp}>
          Last updated:{" "}
          {new Date(sensorData.timestamp * 1000).toLocaleTimeString()}
        </Text>
      )}*/}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f4f6f8",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },

  title: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 20,
    color: "#1f2937",
  },

  // NEW: URL display
  urlContainer: {
    backgroundColor: "#ffffff",
    padding: 12,
    borderRadius: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    alignItems: "center",
  },

  urlLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#6b7280",
    marginBottom: 4,
  },

  urlText: {
    fontSize: 12,
    fontFamily: "monospace",
    color: "#2563eb",
    fontWeight: "600",
  },

  weightContainer: {
    alignItems: "center",
    marginBottom: 20,
    padding: 20,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#e5e7eb",
    minWidth: 250,
  },

  weight: {
    fontSize: 48,
    fontWeight: "800",
    color: "#2563eb",
    marginBottom: 10,
  },

  status: {
    fontSize: 16,
    fontWeight: "700",
  },

  // Sensor data styles
  sensorContainer: {
    backgroundColor: "#ffffff",
    padding: 20,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    width: "100%",
    maxWidth: 400,
  },

  sensorTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 15,
    textAlign: "center",
  },

  sensorGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },

  sensorItem: {
    width: "48%",
    marginBottom: 15,
    alignItems: "center",
  },

  sensorLabel: {
    fontSize: 14,
    color: "#6b7280",
    fontWeight: "500",
    marginBottom: 5,
  },

  sensorValue: {
    fontSize: 16,
    color: "#111827",
    fontWeight: "600",
    textAlign: "center",
  },

  // Status container styles
  statusContainer: {
    padding: 12,
    borderRadius: 10,
    marginBottom: 20,
    minWidth: 200,
    alignItems: "center",
  },

  statusConnected: {
    backgroundColor: "#dcfce7",
    borderColor: "#16a34a",
    borderWidth: 2,
  },

  statusError: {
    backgroundColor: "#fee2e2",
    borderColor: "#dc2626",
    borderWidth: 2,
  },

  statusConnecting: {
    backgroundColor: "#fef3c7",
    borderColor: "#f59e0b",
    borderWidth: 2,
  },

  statusText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },

  buttonContainer: {
    flexDirection: "row",
    gap: 15,
    marginBottom: 10,
  },

  button: {
    paddingVertical: 14,
    paddingHorizontal: 30,
    borderRadius: 10,
    minWidth: 120,
    alignItems: "center",
  },

  tareButton: {
    backgroundColor: "#2563eb",
  },

  reconnectButton: {
    backgroundColor: "#059669",
  },

  // NEW: Direct connect button
  directButton: {
    backgroundColor: "#7c3aed",
  },

  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },

  timestamp: {
    marginTop: 20,
    fontSize: 12,
    color: "#6b7280",
    fontStyle: "italic",
  },
});
