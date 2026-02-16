import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useEffect } from "react";
import {
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function ProductionShiftScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { userId, shift } = route.params;

  useEffect(() => {
    nav.setOptions({
      title: `${shift} Shift - Select Group`,
    });
  }, [shift]);

  const groups = [
    {
      id: 1,
      title: "High Yielder",
      info: "Milking Group",
      icon: "cup-water" as const,
      bg: "#DCFCE7",
    },
    {
      id: 2,
      title: "Medium Yielder",
      info: "Milking Group",
      icon: "cup-water" as const,
      bg: "#E0F2FE",
    },
    {
      id: 3,
      title: "Low Yielder",
      info: "Milking Group",
      icon: "cup-water" as const,
      bg: "#FEF3C7",
    },
  ] as const;

  return (
    <View style={styles.container}>
      <Text style={styles.headerTitle}>Select Milking Group</Text>
      <FlatList
        data={groups}
        keyExtractor={(item) => item.id.toString()}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.85}
            onPress={() =>
              nav.navigate("MilkingAnimalNumber", {
                groupId: item.id,
                userId,
                shift,
                groupTitle: `Group ${item.id} – ${item.title}`,
              })
            }
          >
            {/* ICON */}
            <View style={[styles.iconBox, { backgroundColor: item.bg }]}>
              <MaterialCommunityIcons
                name={item.icon as any}
                size={26}
                color="#1E40AF"
              />
            </View>

            {/* TEXT */}
            <View style={{ flex: 1 }}>
              <Text style={styles.groupTitle}>
                Group {item.id} – {item.title}
              </Text>
              <Text style={styles.extraInfo}>{item.info}</Text>
            </View>

            {/* CHEVRON */}
            <Feather name="chevron-right" size={24} color="#94A3B8" />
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
    paddingTop: 25,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F2937",
    marginBottom: 16,
  },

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
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },

  groupTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1F2937",
  },

  extraInfo: {
    fontSize: 14,
    color: "#64748B",
    marginTop: 2,
  },
});
