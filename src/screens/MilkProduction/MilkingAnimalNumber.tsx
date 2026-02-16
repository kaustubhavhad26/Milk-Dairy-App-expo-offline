import { useDataWithCache } from "@/src/hooks/useDataWithCache";
import { showToast } from "@/src/utils/toastUtil";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import React from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function MilkingAnimalNumber() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { groupId, userId, shift, groupTitle } = route.params;
console.log("milking animal number screen params:", { routeParams: route.params });
  // Unique cache key for this group and user (consistent with AnimalNumbersScreen)
  const cacheKey = `animals_${userId}_${groupId}`;
console.log("cache key:", cacheKey);
  // Use cache-aware data fetching
  const {
    data: animalsRaw = [],
    loading,
    error,
    isCached,
    isStale,
    refetch,
  } = useDataWithCache<any[]>(`/animals/group/${groupId}/${userId}`, {
    cacheKey,
  });

  // Support both { data: [...] } and legacy array
  const animals =
    animalsRaw &&
    typeof animalsRaw === "object" &&
    "data" in animalsRaw &&
    Array.isArray((animalsRaw as any).data)
      ? (animalsRaw as any).data
      : animalsRaw;

  React.useEffect(() => {
    nav.setOptions({
      title: groupTitle || `Group ${groupId}`,
    });
    refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shift, groupId, groupTitle]);

  const goToMilkProduction = (number: string) => {
    if (!number.trim()) {
      showToast({
        type: "error",
        text1: "Error",
        text2: "Please select an animal",
      });
      return;
    }

    nav.navigate("MilkProduction", {
      groupId,
      userId,
      shift,
      animalNumber: number,
    });
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <Text style={styles.header}>{shift} Shift - Select Animal</Text>

      {/* CACHE INDICATOR */}
      {(isCached || isStale) && (
        <View style={{ alignItems: "center", marginBottom: 8 }}>
          <Text style={{ color: "#92400E", fontSize: 12 }}>
            Showing cached data{isStale ? " (Stale)" : ""}
          </Text>
        </View>
      )}

      {/* EMPTY STATE */}
      {!loading && (animals?.length ?? 0) === 0 && (
        <View style={styles.emptyBox}>
          <MaterialCommunityIcons name="cow-off" size={60} color="#CBD5E1" />
          <Text style={styles.emptyTitle}>No animals in this group</Text>
          <Text style={styles.emptyText}>
            Add animals to this group from Herd Information
          </Text>
        </View>
      )}

      {/* LOADING STATE */}
      {loading && (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>Loading animals...</Text>
        </View>
      )}

      {/* ANIMAL LIST */}
      <FlatList
        data={animals}
          keyExtractor={(item, index) =>
  item?.id != null
    ? item.id.toString()
    : `${item.animalNumber}-${index}`
}
       // keyExtractor={(item) => item.id.toString()}
        showsVerticalScrollIndicator={false}
        refreshing={loading}
        onRefresh={refetch}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => goToMilkProduction(item.animalNumber)}
          >
            <View style={styles.iconBox}>
              <MaterialCommunityIcons name="cow" size={26} color="#2563EB" />
            </View>

            <Text style={styles.itemText}>Animal #{item.animalNumber}</Text>

            <Feather name="chevron-right" size={22} color="#94A3B8" />
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    padding: 20,
  },

  header: {
    fontSize: 22,
    fontWeight: "600",
    marginBottom: 16,
    paddingLeft: 8,
    color: "#1F2937",
  },

  /* LIST CARD */
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    padding: 18,
    borderRadius: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.05,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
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

  itemText: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    color: "#1F2937",
  },

  /* EMPTY STATE */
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
