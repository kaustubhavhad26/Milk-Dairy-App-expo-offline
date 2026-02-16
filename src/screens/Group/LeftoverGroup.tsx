import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
} from "react-native";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";

type MenuItem = {
  id: number;
  title: string;
  info: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  bg: string;
};

export default function LeftoverGroupScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<any>();
  const { userId } = route.params;

  const menuItems: MenuItem[] = [
    {
      id: 1,
      title: "High Yielder",
      info: "Milking Group",
      icon: "cup-water",
      bg: "#DCFCE7",
    },
    {
      id: 2,
      title: "Medium Yielder",
      info: "Milking Group",
      icon: "cup-water",
      bg: "#E0F2FE",
    },
    {
      id: 3,
      title: "Low Yielder",
      info: "Milking Group",
      icon: "cup-water",
      bg: "#FEF3C7",
    },
    {
      id: 4,
      title: "Starter Calf",
      info: "0–2 months",
      icon: "cow",
      bg: "#E0E7FF",
    },
    {
      id: 5,
      title: "Starter Calf",
      info: "3–6 months",
      icon: "cow",
      bg: "#E0E7FF",
    },
    {
      id: 6,
      title: "Grower Calf",
      info: "6–12 months",
      icon: "cow",
      bg: "#DBEAFE",
    },
    {
      id: 7,
      title: "Heifer",
      info: "12–24 months",
      icon: "cow",
      bg: "#FEF9C3",
    },
    {
      id: 8,
      title: "Dry Cow",
      info: "Far off (−60 to −21 days)",
      icon: "cow-off",
      bg: "#FEE2E2",
    },
    {
      id: 9,
      title: "Dry Cow",
      info: "Close up (−21 to 0 days)",
      icon: "cow-off",
      bg: "#FEE2E2",
    },
  ];

  return (
    <View style={styles.container}>
      <FlatList
        data={menuItems}
        keyExtractor={(item) => item.id.toString()}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            activeOpacity={0.85}
            onPress={() =>
              nav.navigate("Leftover", {
                groupId: item.id,
                userId,
                groupTitle: `Group ${item.id} – ${item.title}`,
              })
            }
          >
            {/* ICON */}
            <View style={[styles.iconBox, { backgroundColor: item.bg }]}>
              <MaterialCommunityIcons
                name={item.icon}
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

/* ================= STYLES ================= */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F3F4F6",
    padding: 20,
    paddingTop: 25,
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
