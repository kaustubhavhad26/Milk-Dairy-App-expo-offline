
import { API } from "@/src/api/api";
import FloatingWidget from "@/src/components/FloatingWidget";
import { useAuth } from "@/src/context/AuthContext";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import React, { ComponentProps, useEffect, useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  NativeModules,
  PermissionsAndroid,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LineChart } from "react-native-chart-kit";

const { DualNetworking } = NativeModules;

// =========================
// ESP CONFIG - FIXED: Updated IP and WebSocket
// =========================
const ESP_WIFI_SSID = "EDMILK";
const ESP_WIFI_PASS = "12345678";
const ESP_WEBSOCKET_URL = "ws://192.168.80.1:81/";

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

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

const menuItems: {
  id: string;
  title: string;
  icon: IconName;
  route: string;
  color: string;
}[] = [
  {
    id: "0",
    title: "Herd Information",
    icon: "cow",
    route: "Herd Information",
    color: "#16A34A",
  },
  {
    id: "1",
    title: "Ration",
    icon: "food",
    route: "RationGroup",
    color: "#EA580C",
  },
  {
    id: "2",
    title: "Milk Production",
    icon: "cup-water",
    route: "MilkingGroup",
    color: "#0284C7",
  },
  {
    id: "3",
    title: "Leftover",
    icon: "food-off",
    route: "LeftoverGroup",
    color: "#DC2626",
  },
  {
    id: "6",
    title: "Ingredients Store",
    icon: "cart",
    route: "Inventory",
    color: "#7C3AED",
  },
  {
    id: "7",
    title: "Report",
    icon: "file-chart",
    route: "Reports",
    color: "#0F766E",
  },
  {
    id: "8",
    title: "Weight Display",
    icon: "monitor-dashboard",
    route: "Display",
    color: "#9333EA",
  },
];

export default function DashboardScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();

  // Widget data
  const screenWidth = Dimensions.get("window").width;
  const widgetWidth = screenWidth - 32;

  // State for widget scroller
  const [activeWidget, setActiveWidget] = useState(0);

  // State for today's daily feed efficiency
  const [feedEfficiency, setFeedEfficiency] = useState<null | {
    totalHerdStrength: number;
    totalMilkingCows: number;
    totalMilkYield: number;
    farmAvgMilk: number;
    daysInMilk: number;
  }>(null);
  const [loadingFeedEfficiency, setLoadingFeedEfficiency] = useState(false);

  // State for today's DMI (Dry Matter Intake)
  const [dmiToday, setDmiToday] = useState<null | {
    date: string;
    [key: string]: number | string;
  }>(null);
  const [loadingDmi, setLoadingDmi] = useState(false);
  // State for DMI (Dry Matter Intake) rows for chart
  const [dmiRows, setDmiRows] = useState<any[]>([]);
  // State for Milk Yield (Group Wise Daily Milk Avg)
  const [milkYieldRows, setMilkYieldRows] = useState<any[]>([]);
  const [loadingMilkYield, setLoadingMilkYield] = useState(false);

  // =========================
  // WEBSOCKET STATES - UPDATED: Using WebSocket instead of API calls
  // =========================
  const [sensorData, setSensorData] = useState<SensorData | null>(null);
  const [connectionStatus, setConnectionStatus] = useState("INITIALIZING");
  const [loadingHeatStress, setLoadingHeatStress] = useState(false);
  const [heatStressIndex, setHeatStressIndex] = useState<null | {
    thi: number;
    status: string;
    recommendations: string[];
    statusColor: string;
    backgroundColor: string;
    icon: string;
    subtitle: string;
  }>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // =========================
  // WEBSOCKET CONNECTION SETUP - NEW: Added WebSocket functionality
  // =========================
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
      setConnectionStatus("CONNECTING TO SENSORS...");
      await DualNetworking.connectToDeviceWifi(ESP_WIFI_SSID, ESP_WIFI_PASS);
      setConnectionStatus("WIFI CONNECTED");
      // Wait a bit for WiFi to stabilize
      setTimeout(connectWebSocket, 2000);
    } catch (e) {
      console.error("WiFi connection failed:", e);
      setConnectionStatus("WIFI CONNECTION FAILED");
      // Retry WiFi connection after 5 seconds
      reconnectTimeoutRef.current = setTimeout(connectToEsp, 10000);
    }
  };

  const connectWebSocket = () => {
    try {
      setConnectionStatus("CONNECTING TO WEBSOCKET...");
      console.log("🔗 Dashboard: Connecting to WebSocket:", ESP_WEBSOCKET_URL);

      wsRef.current = new WebSocket(ESP_WEBSOCKET_URL);

      wsRef.current.onopen = () => {
        console.log("✅ Dashboard: WebSocket connected successfully");
        setConnectionStatus("CONNECTED - READING SENSORS");
      };

      wsRef.current.onmessage = (event) => {
        try {
          console.log("📡 Dashboard: WebSocket raw data:", event.data);
          const data: SensorData = JSON.parse(event.data);

          if (data.type === "sensorData") {
            console.log("✅ Dashboard: Parsed sensor data:", data);
            setSensorData(data);
            setConnectionStatus("SENSORS ACTIVE");

            // Calculate Heat Stress Index when sensor data is received
            if (data.temperature && data.humidity) {
              calculateHeatStressIndex(data.temperature, data.humidity);
            }
          }
        } catch (error) {
          console.error("❌ Dashboard: Error parsing WebSocket data:", error);
          console.log("Raw data that failed to parse:", event.data);
          setConnectionStatus("DATA PARSE ERROR");
        }
      };

      wsRef.current.onerror = (error) => {
        console.error("❌ Dashboard: WebSocket error:", error);
        setConnectionStatus("WEBSOCKET ERROR");
      };

      wsRef.current.onclose = (event) => {
        console.log(
          "🔌 Dashboard: WebSocket closed:",
          event.code,
          event.reason,
        );
        setConnectionStatus("SENSORS OFFLINE");
        setSensorData(null);

        // Auto-reconnect after 10 seconds if not manually disconnected
        if (event.code !== 1000) {
          console.log("🔄 Dashboard: Scheduling reconnection...");
          reconnectTimeoutRef.current = setTimeout(() => {
            console.log("🔄 Dashboard: Attempting WebSocket reconnection...");
            connectWebSocket();
          }, 10000);
        }
      };
    } catch (error) {
      console.error("❌ Dashboard: WebSocket connection error:", error);
      setConnectionStatus("CONNECTION FAILED");

      // Retry connection after 10 seconds
      reconnectTimeoutRef.current = setTimeout(connectWebSocket, 10000);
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
      console.log("🔌 Dashboard: Disconnecting WebSocket...");
      wsRef.current.close(1000, "Manual disconnect");
      wsRef.current = null;
    }

    // Reset states
    setConnectionStatus("DISCONNECTED");
    setSensorData(null);
  };

  // =========================
  // HEAT STRESS CALCULATION - UPDATED: Now uses WebSocket data
  // =========================
  const calculateHeatStressIndex = async (temperature: number, humidity: number) => {
    setLoadingHeatStress(true);
    try {
      const rh = humidity / 100;
      const thi = 0.8 * temperature + rh * (temperature - 14.4) + 46.4;

      let status = "Normal";
      let recommendations: string[] = [];
      let statusColor = "#16a34a";
      let backgroundColor = "#dcfce7";
      let icon = "✓";
      let subtitle = "Cows are comfortable";

      // Determine stress level with detailed recommendations
      if (thi >= 58 && thi <= 67) {
        status = "Mild Stress";
        statusColor = "#f59e0b";
        backgroundColor = "#fef3c7";
        icon = "⚠";
        subtitle = "Monitor cows closely";
        recommendations = [
          "Increase air movement with fans",
          "Provide adequate shade",
          "Ensure fresh water availability",
          "Monitor feed intake",
        ];
      } else if (thi >= 68 && thi <= 75) {
        status = "Moderate Stress";
        statusColor = "#f97316";
        backgroundColor = "#fed7aa";
        icon = "⚠⚠";
        subtitle = "Take preventive action";
        recommendations = [
          "Increase ventilation significantly",
          "Provide cooling systems",
          "Adjust feeding times to cooler periods",
          "Monitor water consumption closely",
          "Consider dietary adjustments",
        ];
      } else if (thi >= 76 && thi <= 84) {
        status = "Severe Stress";
        statusColor = "#dc2626";
        backgroundColor = "#fecaca";
        icon = "🚨";
        subtitle = "Immediate action required";
        recommendations = [
          "Activate all cooling systems",
          "Provide sprinklers/misters",
          "Move animals to shaded areas",
          "Increase water points",
          "Feed during night hours only",
          "Monitor for heat exhaustion",
        ];
      } else if (thi >= 85) {
        status = "Emergency";
        statusColor = "#7f1d1d";
        backgroundColor = "#f87171";
        icon = "🆘";
        subtitle = "Critical heat emergency";
        recommendations = [
          "EMERGENCY: Activate all cooling",
          "Provide immediate shade",
          "Continuous water spray",
          "Stop all movement of animals",
          "Monitor vital signs",
          "Contact veterinarian",
        ];
      } else if (thi < 58) {
        status = "Cold Stress";
        statusColor = "#1e40af";
        backgroundColor = "#bfdbfe";
        icon = "❄";
        subtitle = "Cows may be cold";
        recommendations = [
          "Provide windbreaks",
          "Ensure dry bedding",
          "Increase feed energy content",
          "Check water systems for freezing",
        ];
      }

      setHeatStressIndex({
        thi: Number(thi.toFixed(1)),
        status,
        recommendations,
        statusColor,
        backgroundColor,
        icon,
        subtitle,
      });

      // Save to backend
      if (user?.id) {
        try {
          await API.post("/heat-stress", {
            userId: user.id,
            date: new Date().toISOString(),
            temperature,
            humidity,
            thi: Number(thi.toFixed(1)),
            status,
            recommendations: recommendations[0] || "",
            statusColor,
            backgroundColor,
            icon,
            subtitle,
          });
        } catch (err) {
          // Optionally handle error
          console.log("Failed to save heat stress data", err);
        }
      }
    } catch (error) {
      console.error("Failed to calculate heat stress:", error);
      setHeatStressIndex(null);
    } finally {
      setLoadingHeatStress(false);
    }
  };

  // Fetch group-wise daily milk avg for Milk Yield widget
  useEffect(() => {
    const fetchMilkYield = async () => {
      if (!user?.id) return;
      setLoadingMilkYield(true);
      try {
        const today = new Date();
        const from = new Date(today);
        from.setDate(today.getDate() - 6);
        const format = (d: Date) => {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");
          return `${y}-${m}-${day}`;
        };
        const res = await API.get("/report/group-wise-daily-milk-avg", {
          params: {
            userId: user.id,
            from: format(from),
            to: format(today),
          },
        });
        setMilkYieldRows(res.data.data || []);
      } catch (e) {
        setMilkYieldRows([]);
      } finally {
        setLoadingMilkYield(false);
      }
    };
    fetchMilkYield();
  }, [user?.id]);

  useEffect(() => {
    const fetchFeedEfficiency = async () => {
      if (!user?.id) return;
      setLoadingFeedEfficiency(true);
      try {
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, "0");
        const day = String(today.getDate()).padStart(2, "0");
        const formattedDate = `${year}-${month}-${day}`;
        const response = await API.get("/report/daily-feed-efficiency", {
          params: { userId: user.id, date: formattedDate },
        });
        setFeedEfficiency(response.data);
      } catch (error) {
        setFeedEfficiency(null);
      } finally {
        setLoadingFeedEfficiency(false);
      }
    };
    fetchFeedEfficiency();
  }, [user?.id]);

  // Fetch today's DMI (Dry Matter Intake) for the widget
  useEffect(() => {
    const fetchDmiToday = async () => {
      if (!user?.id) return;
      setLoadingDmi(true);
      try {
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, "0");
        const day = String(today.getDate()).padStart(2, "0");
        const formattedDate = `${year}-${month}-${day}`;
        // Fetch 7 days of DMI data for the chart
        const from = new Date(today);
        from.setDate(today.getDate() - 6);
        const format = (d: Date) => {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, "0");
          const day = String(d.getDate()).padStart(2, "0");
          return `${y}-${m}-${day}`;
        };
        const res = await API.get("/report/daily-average-dmi", {
          params: { from: format(from), to: formattedDate, userId: user.id },
        });
        // The API returns an array of rows
        const rows = res.data?.data || [];
        setDmiToday(rows.length > 0 ? rows[rows.length - 1] : null);
        setDmiRows(rows);
      } catch (err) {
        setDmiToday(null);
        setDmiRows([]);
      } finally {
        setLoadingDmi(false);
      }
    };
    fetchDmiToday();
  }, [user?.id]);

  const widgets = [
    {
      title: "Heat Stress Indicator",
      content: loadingHeatStress ? (
        <View style={{ alignItems: "center" }}>
          <Text style={{ color: "#6b7280", fontSize: 14 }}>
            Loading sensors...
          </Text>
        </View>
      ) : sensorData && heatStressIndex ? (
        <View style={{ width: "100%", flex: 1 }}>
          {/* Professional Card Design */}
          <View
            style={{
              backgroundColor: heatStressIndex.backgroundColor,
              borderRadius: 12,
              padding: 12,
              marginHorizontal: 4,
              marginTop: 4,
              borderLeftWidth: 6,
              borderLeftColor: heatStressIndex.statusColor,
              shadowColor: heatStressIndex.statusColor,
              shadowOffset: { width: 0, height: 3 },
              shadowOpacity: 0.25,
              shadowRadius: 6,
              elevation: 5,
              minHeight: 120,
              justifyContent: "space-between",
            }}
          >
            {/* Header with status */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginBottom: 8,
              }}
            >
              <Text style={{ fontSize: 20, marginRight: 8 }}>
                {heatStressIndex.icon}
              </Text>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "800",
                    color: heatStressIndex.statusColor,
                  }}
                >
                  {heatStressIndex.status}
                </Text>
                <Text style={{ fontSize: 12, color: "#4b5563" }}>
                  {heatStressIndex.subtitle}
                </Text>
              </View>
            </View>

            {/* Sensor readings */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                marginBottom: 8,
                backgroundColor: "rgba(255,255,255,0.7)",
                borderRadius: 8,
                padding: 8,
              }}
            >
              <View style={{ alignItems: "center" }}>
                <Text
                  style={{ fontSize: 18, fontWeight: "700", color: "#dc2626" }}
                >
                  {sensorData.temperature?.toFixed(1)}°C
                </Text>
                <Text style={{ fontSize: 10, color: "#6b7280" }}>
                  Temperature
                </Text>
              </View>
              <View style={{ alignItems: "center" }}>
                <Text
                  style={{ fontSize: 18, fontWeight: "700", color: "#2563eb" }}
                >
                  {sensorData.humidity?.toFixed(1)}%
                </Text>
                <Text style={{ fontSize: 10, color: "#6b7280" }}>Humidity</Text>
              </View>
              <View style={{ alignItems: "center" }}>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: "700",
                    color: heatStressIndex.statusColor,
                  }}
                >
                  {heatStressIndex.thi}
                </Text>
                <Text style={{ fontSize: 10, color: "#6b7280" }}>THI</Text>
              </View>
            </View>

            {/* Recommendations */}
            <Text
              style={{
                fontSize: 12,
                fontWeight: "600",
                color: "#1f2937",
                marginBottom: 6,
                textAlign: "center",
              }}
            >
              Recommendations:
            </Text>

            {/* First recommendation */}
            <View
              style={{
                backgroundColor: "rgba(255,255,255,0.6)",
                borderRadius: 6,
                padding: 6,
                marginBottom: 4,
              }}
            >
              <Text
                style={{
                  fontSize: 10,
                  color: "#374151",
                  fontWeight: "500",
                  textAlign: "center",
                }}
              >
                {heatStressIndex.recommendations[0] ||
                  "Monitor animals regularly"}
              </Text>
            </View>

            {/* Connection status and timestamp */}
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  fontSize: 8,
                  color: connectionStatus.includes("ACTIVE")
                    ? "#16a34a"
                    : "#ef4444",
                  fontWeight: "600",
                }}
              >
                {connectionStatus}
              </Text>
              <Text
                style={{
                  fontSize: 8,
                  color: "#6b7280",
                  fontStyle: "italic",
                }}
              >
                Updated:{" "}
                {new Date(sensorData.timestamp * 1000).toLocaleTimeString()}
              </Text>
            </View>
          </View>
        </View>
      ) : (
        <View style={{ alignItems: "center", padding: 10 }}>
          <Text style={{ fontSize: 18, marginBottom: 4 }}>🌡️❌</Text>
          <Text
            style={{
              color: "#ef4444",
              fontSize: 13,
              marginBottom: 4,
              fontWeight: "600",
            }}
          >
            Sensor Offline
          </Text>
          <Text
            style={{
              color: "#6b7280",
              fontSize: 10,
              textAlign: "center",
              lineHeight: 14,
            }}
          >
            {connectionStatus}
          </Text>
          <TouchableOpacity
            style={{
              backgroundColor: "#2563eb",
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 6,
              marginTop: 8,
            }}
            onPress={() => {
              disconnectWebSocket();
              setTimeout(connectToEsp, 1000);
            }}
          >
            <Text style={{ color: "white", fontSize: 10, fontWeight: "600" }}>
              Reconnect
            </Text>
          </TouchableOpacity>
        </View>
      ),
    },
    {
      title: "Daily Feed Efficiency",
      content: loadingFeedEfficiency ? (
        <Text>Loading...</Text>
      ) : feedEfficiency ? (
        <View style={{ width: "100%" }}>
          <Text
            style={{
              fontWeight: "700",
              color: "#2563EB",
              fontSize: 16,
              marginBottom: 6,
              marginTop: 10,
              textAlign: "center",
            }}
          >
            Today&apos;s Summary
          </Text>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
            }}
          >
            <View
              style={{
                flex: 1,
                minWidth: 120,
                marginBottom: 6,
                marginTop: 4,
                marginLeft: 10,
              }}
            >
              <Text style={{ fontSize: 12, color: "#6b7280" }}>Total Herd</Text>
              <Text
                style={{ fontSize: 14, fontWeight: "700", color: "#111827" }}
              >
                {feedEfficiency.totalHerdStrength}
              </Text>
            </View>
            <View
              style={{
                flex: 1,
                minWidth: 120,
                marginBottom: 6,
                marginTop: 4,
                marginRight: 10,
              }}
            >
              <Text style={{ fontSize: 12, color: "#6b7280" }}>
                Milking Cows
              </Text>
              <Text
                style={{ fontSize: 14, fontWeight: "700", color: "#111827" }}
              >
                {feedEfficiency.totalMilkingCows}
              </Text>
            </View>
          </View>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
            }}
          >
            <View
              style={{
                flex: 1,
                minWidth: 120,
                marginBottom: 6,
                marginTop: 4,
                marginLeft: 10,
              }}
            >
              <Text style={{ fontSize: 12, color: "#6b7280" }}>
                Total Milk (L)
              </Text>
              <Text
                style={{ fontSize: 14, fontWeight: "700", color: "#111827" }}
              >
                {feedEfficiency.totalMilkYield?.toFixed(1) || "0.0"}
              </Text>
            </View>
            <View
              style={{
                flex: 1,
                minWidth: 120,
                marginBottom: 6,
                marginTop: 4,
                marginRight: 10,
              }}
            >
              <Text style={{ fontSize: 12, color: "#6b7280" }}>
                Farm Avg (L)
              </Text>
              <Text
                style={{ fontSize: 14, fontWeight: "700", color: "#111827" }}
              >
                {feedEfficiency.farmAvgMilk?.toFixed(1) || "0.0"}
              </Text>
            </View>
          </View>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
            }}
          >
            <View
              style={{
                flex: 1,
                minWidth: 120,
                marginBottom: 6,
                marginTop: 4,
                marginLeft: 10,
              }}
            >
              <Text style={{ fontSize: 12, color: "#6b7280" }}>
                Days in Milk
              </Text>
              <Text
                style={{ fontSize: 14, fontWeight: "700", color: "#111827" }}
              >
                {feedEfficiency.daysInMilk || "N/A"}
              </Text>
            </View>
          </View>
        </View>
      ) : (
        <Text style={{ color: "#ef4444" }}>No data for today</Text>
      ),
    },
    {
      title: "Dry Matter Intake",
      content: loadingDmi ? (
        <Text>Loading...</Text>
      ) : dmiRows && dmiRows.length > 0 ? (
        <View style={{ width: "100%" }}>
          <LineChart
            data={{
              labels: dmiRows
                .filter((r) => r.date !== "7 Day Avg")
                .map((r) => {
                  const d = new Date(r.date);
                  const day = String(d.getDate()).padStart(2, "0");
                  const month = String(d.getMonth() + 1).padStart(2, "0");
                  return `${day}-${month}`;
                }),
              datasets: [
                {
                  data: dmiRows
                    .filter((r) => r.date !== "7 Day Avg")
                    .map((r) => r.group1),
                  color: () => "#667eea",
                  strokeWidth: 3,
                },
                {
                  data: dmiRows
                    .filter((r) => r.date !== "7 Day Avg")
                    .map((r) => r.group2),
                  color: () => "#f97316",
                  strokeWidth: 3,
                },
                {
                  data: dmiRows
                    .filter((r) => r.date !== "7 Day Avg")
                    .map((r) => r.group3),
                  color: () => "#10b981",
                  strokeWidth: 3,
                },
              ],
              legend: ["Group 1", "Group 2", "Group 3"],
            }}
            width={widgetWidth - 8}
            height={120}
            yAxisSuffix=" kg"
            chartConfig={{
              backgroundGradientFrom: "#fff",
              backgroundGradientTo: "#fff",
              decimalPlaces: 1,
              color: () => "#000",
              labelColor: () => "#555",
              propsForDots: {
                r: "4",
                strokeWidth: "2",
                stroke: "#fff",
              },
            }}
            bezier
            style={{
              borderRadius: 10,
              marginHorizontal: 0,
              marginVertical: 2,
            }}
          />
        </View>
      ) : (
        <Text style={{ color: "#ef4444" }}>No DMI data</Text>
      ),
    },
    {
      title: "Milk Yield",
      content: loadingMilkYield ? (
        <Text>Loading...</Text>
      ) : milkYieldRows && milkYieldRows.length > 0 ? (
        <View style={{ width: "100%" }}>
          <LineChart
            data={{
              labels: milkYieldRows
                .filter((r) => r.date !== "7 Day Avg")
                .map((r) => {
                  const d = new Date(r.date);
                  const day = String(d.getDate()).padStart(2, "0");
                  const month = String(d.getMonth() + 1).padStart(2, "0");
                  return `${day}-${month}`;
                }),
              datasets: [
                {
                  data: milkYieldRows
                    .filter((r) => r.date !== "7 Day Avg")
                    .map((r) => r.group1),
                  color: () => "#667eea",
                  strokeWidth: 3,
                },
                {
                  data: milkYieldRows
                    .filter((r) => r.date !== "7 Day Avg")
                    .map((r) => r.group2),
                  color: () => "#f97316",
                  strokeWidth: 3,
                },
                {
                  data: milkYieldRows
                    .filter((r) => r.date !== "7 Day Avg")
                    .map((r) => r.group3),
                  color: () => "#10b981",
                  strokeWidth: 3,
                },
              ],
              legend: ["Group 1", "Group 2", "Group 3"],
            }}
            width={widgetWidth - 8}
            height={120}
            yAxisSuffix=" L"
            chartConfig={{
              backgroundGradientFrom: "#fff",
              backgroundGradientTo: "#fff",
              decimalPlaces: 1,
              color: () => "#000",
              labelColor: () => "#555",
              propsForDots: {
                r: "4",
                strokeWidth: "2",
                stroke: "#fff",
              },
            }}
            bezier
            style={{
              borderRadius: 10,
              marginHorizontal: 0,
              marginVertical: 2,
            }}
          />
        </View>
      ) : (
        <Text style={{ color: "#ef4444" }}>No milk yield data</Text>
      ),
    },
  ];

  // Render widgets as a horizontal FlatList (paging)
  const renderWidgets = () => (
    <View style={{ backgroundColor: "#F3F4F6" }}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={widgetWidth}
        decelerationRate="fast"
        onMomentumScrollEnd={(e) => {
          const page = Math.round(
            e.nativeEvent.contentOffset.x /
              (e.nativeEvent.layoutMeasurement.width || 1),
          );
          setActiveWidget(page);
        }}
        style={styles.widgetScroller}
        contentContainerStyle={{ alignItems: "stretch" }}
      >
        {widgets.map((widget, idx) => (
          <View key={idx} style={[styles.widgetCard, { width: widgetWidth }]}>
            <Text style={styles.widgetTitle}>{widget.title}</Text>
            <View style={styles.widgetBox}>{widget.content}</View>
          </View>
        ))}
      </ScrollView>
      {/* Dots indicator */}
      <View style={styles.dotsContainer}>
        {widgets.map((_, idx) => (
          <View
            key={idx}
            style={[styles.dot, activeWidget === idx ? styles.dotActive : null]}
          />
        ))}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: "#F3F4F6" }}>
      {renderWidgets()}
      <FlatList
        contentContainerStyle={[styles.container, { paddingBottom: 220 }]}
        data={menuItems}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={true}
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() =>
              navigation.navigate(item.route, { userId: user?.id })
            }
            style={styles.menuItem}
          >
            <View style={styles.menuRow}>
              <View
                style={[
                  styles.iconWrapper,
                  { backgroundColor: item.color + "20" },
                ]}
              >
                <MaterialCommunityIcons
                  name={item.icon}
                  size={24}
                  color={item.color}
                />
              </View>
              <Text style={styles.menuTitle}>{item.title}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
      <FloatingWidget />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: "#F3F4F6",
  },
  widgetScroller: {
    flexGrow: 0,
    marginBottom: 10,
  },
  widgetCard: {
    backgroundColor: "#EEF2FF",
    borderRadius: 20,
    padding: 24,
    marginHorizontal: 6,
    marginBottom: 16,
    paddingHorizontal: 10,
    shadowColor: "#6366F1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },

  widgetTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#3730A3",
    marginBottom: 12,
    textAlign: "left",
    letterSpacing: 0.5,
  },
  widgetBox: {
    height: 200,
    borderRadius: 16,
    backgroundColor: "#F8FAFC",
    justifyContent: "flex-start",
    alignItems: "stretch",
    marginBottom: 8,
    shadowColor: "#6366F1",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
    padding: 12,
  },
  dotsContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 22,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#D1D5DB",
    marginHorizontal: 5,
    borderWidth: 1,
    borderColor: "#A5B4FC",
  },
  dotActive: {
    backgroundColor: "#6366F1",
    borderColor: "#3730A3",
    borderWidth: 2,
  },
  menuItem: {
    backgroundColor: "#fff",
    borderRadius: 8,
    marginBottom: 12,
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: "#fff",
    borderRadius: 8,
    shadowColor: "#6366F1",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 2,
    elevation: 1,
  },
  iconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    backgroundColor: "#EEF2FF",
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111",
    marginLeft: 2,
  },
});
