import React from "react";
import { View, Text, StyleSheet } from "react-native";

export default function TestReportsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Test Reports section is coming soon!</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  text: {
    fontSize: 20,
    color: "#6366F1",
    fontWeight: "bold",
  },
});
