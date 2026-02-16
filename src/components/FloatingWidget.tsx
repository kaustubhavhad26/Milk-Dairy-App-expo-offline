import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import React from "react";
import {
  Alert,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function FloatingWidget() {
  const navigation = useNavigation<any>();
  // Show a simple alert for 'Coming soon!'
  const showComingSoon = (label: string) => {
    Alert.alert(label, "This feature is coming soon!");
  };

  return (
    <View style={styles.fabContainer}>
      <View style={styles.fabBar}>
        <TouchableOpacity
          onPress={() => navigation.navigate("Dashboard")}
          style={styles.fabItem}
        >
          <Ionicons
            name="home"
            size={28}
            color="#6366F1"
            style={styles.fabIcon}
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.fabItem}
          onPress={() => navigation.navigate("Services")}
        >
          <Ionicons
            name="construct"
            size={28}
            color="#0ea5e9"
            style={styles.fabIcon}
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.fabItem}
          onPress={() => navigation.navigate("TestReports")}
        >
          <Ionicons
            name="document-text"
            size={28}
            color="#7c3aed"
            style={styles.fabIcon}
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.fabItem}
          onPress={() => navigation.navigate("ContactScreen")}
        >
          <Ionicons
            name="call"
            size={28}
            color="#22c55e"
            style={styles.fabIcon}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fabContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 16,
    alignItems: "center",
    zIndex: 100,
  },
  fabBar: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 40,
    paddingVertical: 10,
    paddingHorizontal: 24,
    elevation: 16,
    shadowColor: "#6366F1",
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    alignItems: "center",
    justifyContent: "space-between",
    width: "94%",
    minWidth: 320,
    maxWidth: 600,
  },
  fabItem: {
    marginHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    padding: 6,
    borderRadius: 24,
    backgroundColor: "rgba(99,102,241,0.06)",
    // subtle hover effect on press
  },
  fabIcon: {
    alignSelf: "center",
  },
});
