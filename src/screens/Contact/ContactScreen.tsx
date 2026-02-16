import React from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Linking,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function ContactScreen() {
  const openWhatsApp = () => {
    Linking.openURL("https://wa.me/919113272088");
  };
  const openMail = () => {
    Linking.openURL("mailto:theerth.ellitedairymen@gmail.com");
  };
  return (
    <View style={styles.container}>
      <View style={styles.headerBox}>
        <Ionicons
          name="person-circle"
          size={60}
          color="#6366f1"
          style={{ marginBottom: 8 }}
        />
        <Text style={styles.header}>Contact Us</Text>
        <Text style={styles.subheader}>We&apos;re here to help you!</Text>
      </View>
      <View style={styles.card}>
        <TouchableOpacity style={styles.row} onPress={openWhatsApp}>
          <View style={styles.iconCircle}>
            <Ionicons name="logo-whatsapp" size={28} color="#22c55e" />
          </View>
          <View style={styles.infoBox}>
            <Text style={styles.label}>WhatsApp / Call</Text>
            <Text style={styles.value}>+91 9113272088</Text>
          </View>
        </TouchableOpacity>
        <View style={styles.divider} />
        <TouchableOpacity style={styles.row} onPress={openMail}>
          <View style={styles.iconCircle}>
            <Ionicons name="mail" size={26} color="#f59e42" />
          </View>
          <View style={styles.infoBox}>
            <Text style={styles.label}>Email</Text>
            <Text style={styles.value}>theerth.ellitedairymen@gmail.com</Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f3f4f6",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  headerBox: {
    alignItems: "center",
    marginBottom: 18,
  },
  header: {
    fontSize: 26,
    fontWeight: "800",
    color: "#3730A3",
    marginBottom: 2,
    letterSpacing: 0.2,
  },
  subheader: {
    fontSize: 15,
    color: "#64748b",
    marginBottom: 8,
    fontWeight: "500",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 22,
    width: 340,
    elevation: 5,
    shadowColor: "#6366F1",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  iconCircle: {
    backgroundColor: "#f1f5f9",
    borderRadius: 22,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
    shadowColor: "#6366F1",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  infoBox: {
    flex: 1,
  },
  label: {
    fontSize: 15,
    color: "#6366f1",
    fontWeight: "700",
    marginBottom: 2,
  },
  value: {
    fontSize: 16,
    color: "#22223b",
    fontWeight: "600",
  },
  divider: {
    height: 1,
    backgroundColor: "#e5e7eb",
    marginVertical: 8,
    borderRadius: 1,
  },
});
