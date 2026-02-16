import { getFromCache, saveToCache } from "@/src/utils/cacheManager";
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

export default function RationHistoryScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { rationGroupId, userId } = route.params;

  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    nav.setOptions({ title: "History" });
    loadHistory();
  }, []);

  const historyCacheKey = `ration_history_${rationGroupId}_${userId}`;
  const loadHistory = async () => {
    // Always show cache first if available
    const cached = await getFromCache(historyCacheKey);
    if (cached && Array.isArray(cached.data)) {
      setData(cached.data);
    }
    // Fetch from API in background
    try {
      const res = await API.get(
        `/ration/group/${rationGroupId}/history/${userId}`,
      );
      setData(res.data);
      await saveToCache(historyCacheKey, { data: res.data });
    } finally {
      setLoading(false);
    }
  };

  const renderRow = ({ item }: { item: any }) => (
    <View style={styles.row}>
      <Text style={[styles.cell, styles.dateCol]}>{item.date}</Text>
      <Text style={styles.cell}>{item.totalTmrQty}</Text>
      <Text style={styles.cell}>{item.leftoverQty}</Text>
      <Text style={styles.cell}>{item.animalCount}</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* TABLE HEADER */}
      <View style={styles.headerRow}>
        <Text style={[styles.headerCell, styles.dateCol]}>Date</Text>
        <Text style={styles.headerCell}>Kg</Text>
        <Text style={styles.headerCell}>Leftover</Text>
        <Text style={styles.headerCell}>No</Text>
      </View>

      {/* TABLE */}
      <FlatList
        data={data}
        keyExtractor={(_, i) => i.toString()}
        renderItem={renderRow}
      />

      {/* CLOSE */}
      <TouchableOpacity style={styles.closeBtn} onPress={() => nav.goBack()}>
        <Text style={styles.closeText}>Close</Text>
      </TouchableOpacity>
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#E5E7EB",
    padding: 8,
  },

  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  /* HEADER */
  headerRow: {
    flexDirection: "row",
    backgroundColor: "#9CA3AF",
    paddingVertical: 6,
  },

  headerCell: {
    flex: 1,
    fontWeight: "800",
    color: "#000",
    textAlign: "center",
  },

  dateCol: {
    flex: 1.2,
    textAlign: "left",
    paddingLeft: 6,
  },

  /* ROW */
  row: {
    flexDirection: "row",
    backgroundColor: "#F3F4F6",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderColor: "#D1D5DB",
  },

  cell: {
    flex: 1,
    textAlign: "center",
    fontWeight: "600",
  },

  /* CLOSE BUTTON */
  closeBtn: {
    backgroundColor: "#16A34A",
    padding: 14,
    borderRadius: 6,
    marginTop: 8,
  },

  closeText: {
    color: "#fff",
    textAlign: "center",
    fontSize: 16,
    fontWeight: "800",
  },
});
