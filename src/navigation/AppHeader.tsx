import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useNetwork } from "../network/NetworkContext";

export default function AppHeader({ title }: { title: string }) {
  const { logout } = useAuth();
  const navigation = useNavigation<any>();
  const route = useRoute();
  const { internetOnline, machineConnected } = useNetwork();

  // Screens where BACK BUTTON should NOT be shown
  const rootScreens = ["MainStacks", "Dashboard"];

  const showBack = !rootScreens.includes(route.name);

  return (
    <View style={styles.header}>
      {/* LEFT SIDE */}
      {showBack ? (
        // BACK BUTTON
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.iconButton}
        >
          <Ionicons name="arrow-back" size={32} color="#fff" />
        </TouchableOpacity>
      ) : (
        // PROFILE ICON only for root screens
        <TouchableOpacity
          onPress={() => navigation.navigate("ProfileScreen")}
          style={styles.iconButton}
        >
          <Ionicons name="person-circle-outline" size={36} color="#fff" />
        </TouchableOpacity>
      )}

      {/* TITLE IN CENTER */}
      <Text style={styles.title}>{title}</Text>

      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {/* WIFI ICON - Machine Connection */}
        <Ionicons
          name={machineConnected ? "wifi" : "wifi-outline"}
          size={26}
          color={machineConnected ? "#22C55E" : "#EF4444"} // green if machine connected, red if not
          style={{ marginRight: 10 }}
        />

        {/* CLOUD ICON - Internet Connection Only */}
        <Ionicons
          name={internetOnline ? "cloud-done" : "cloud-offline"}
          size={26}
          color={internetOnline ? "#22C55E" : "#EF4444"} // green if internet, red if not
          style={{ marginRight: 10 }}
        />

        {/* LOGOUT */}
        <TouchableOpacity onPress={logout} style={styles.iconButton}>
          <Ionicons name="log-out-outline" size={30} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    width: "100%",
    paddingTop: 55,
    paddingBottom: 5,
    paddingHorizontal: 15,
    backgroundColor: "#9ea0a3ff",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  title: {
    color: "#fff",
    fontSize: 20,
    fontWeight: 600,
  },
  iconButton: {
    padding: 5,
  },
  machineStatus: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 8,
  },

  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 4,
  },

  statusText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
});
