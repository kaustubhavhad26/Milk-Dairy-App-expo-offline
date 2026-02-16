import { getFromCache, saveToCache } from "@/src/utils/cacheManager";
import { showToast } from "@/src/utils/toastUtil";
import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { API } from "../../api/api";

export default function MixAccuracyScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  const { rationGroupId } = route.params;

  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // ------------------------
  // LOAD MIX ACCURACY DATA
  // ------------------------
  useEffect(() => {
    navigation.setOptions({ title: "Mix Accuracy" });
    fetchAccuracy();
  }, []);

  const mixAccuracyKey = `mix_accuracy_${rationGroupId}`;
  const fetchAccuracy = async () => {
    try {
      setLoading(true);
      // Always show cache first if available
      const cached = await getFromCache(mixAccuracyKey);
      if (cached && Array.isArray(cached.data)) {
        setLogs(cached.data);
      }
      // Fetch from API in background
      try {
        const res = await API.get(
          `/ration/group/${rationGroupId}/mix-accuracy`,
        );
        setLogs(res.data || []);
        await saveToCache(mixAccuracyKey, { data: res.data || [] });
      } catch {}
    } catch (err) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Failed to load mix accuracy",
      });
    } finally {
      setLoading(false);
    }
  };

  // ------------------------
  // OVERALL ACCURACY
  // ------------------------
  const overallAccuracy =
    logs.length > 0
      ? logs.reduce((sum, i) => sum + i.accuracyPercent, 0) / logs.length
      : 0;

  // ------------------------
  // RENDER ITEM
  // ------------------------
  const renderItem = ({ item }: any) => {
    const accuracyColor =
      item.accuracyPercent >= 95
        ? "#16A34A"
        : item.accuracyPercent >= 90
          ? "#F59E0B"
          : "#DC2626";

    return (
      <View style={styles.row}>
        <Text style={styles.ingName}>{item.ingredient?.name}</Text>

        <View style={styles.valuesRow}>
          <Text style={styles.valueText}>
            Planned: {item.plannedQty.toFixed(2)} kg
          </Text>
          <Text style={styles.valueText}>
            Actual: {item.actualQty.toFixed(2)} kg
          </Text>
        </View>

        <Text style={[styles.accuracy, { color: accuracyColor }]}>
          {item.accuracyPercent.toFixed(1)} %
        </Text>
      </View>
    );
  };

  // ------------------------
  // LOADER
  // ------------------------
  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // ------------------------
  // UI
  // ------------------------
  return (
    <View style={styles.container}>
      {/* SUMMARY */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Overall Accuracy</Text>
        <Text style={styles.summaryValue}>{overallAccuracy.toFixed(1)} %</Text>
      </View>

      {/* LIST */}
      <FlatList
        data={logs}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 20 }}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No mix data available</Text>
        }
      />

      {/* CLOSE */}
      <TouchableOpacity
        style={styles.closeBtn}
        onPress={() => navigation.popToTop()}
      >
        <Text style={styles.closeText}>Close</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    padding: 16,
  },
  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 20,
    marginBottom: 16,
    alignItems: "center",
    elevation: 2,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#6B7280",
  },
  summaryValue: {
    fontSize: 32,
    fontWeight: "900",
    color: "#2563EB",
    marginTop: 6,
  },
  row: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 1,
  },
  ingName: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 6,
    color: "#111827",
  },
  valuesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  valueText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
  },
  accuracy: {
    marginTop: 8,
    fontSize: 20,
    fontWeight: "900",
    textAlign: "right",
  },
  closeBtn: {
    backgroundColor: "#16A34A",
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 10,
  },
  closeText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  emptyText: {
    textAlign: "center",
    marginTop: 40,
    color: "#6B7280",
    fontSize: 16,
  },
});
