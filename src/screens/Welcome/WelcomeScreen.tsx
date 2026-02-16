import { useNavigation } from "@react-navigation/native";
import React from "react";
import { Image, StyleSheet, Text, View, Dimensions } from "react-native";

export default function WelcomeScreen() {
  const navigation = useNavigation<any>();

  React.useEffect(() => {
    const timer = setTimeout(() => {
      navigation.replace("Dashboard");
    }, 1000);
    return () => clearTimeout(timer);
  }, [navigation]);

  const screenWidth = Dimensions.get("window").width;
  return (
    <View style={styles.container}>
      {/* Top Logo */}
      <Image
        source={require("../../../assets/images/full-logo.jpeg")}
        style={[styles.logo, { width: screenWidth - 100, height: 120 }]}
        resizeMode="contain"
      />
      {/* Black line */}
      <View style={[styles.divider, { width: screenWidth - 60 }]} />

      {/* Tagline */}
      <Text style={styles.title}>
        WORLD CLASS DAIRY NUTRITION AT YOUR FINGERTIPS
      </Text>

      {/* Cow Image */}
      <Image
        source={require("../../../assets/images/cow-img.png")}
        style={[styles.image, { width: screenWidth - 40, height: 280 }]}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  logo: {
    width: 200,
    height: 80,
    marginBottom: 10,
    alignSelf: "center",
  },
  divider: {
    height: 3,
    backgroundColor: "#111",
    marginVertical: 12,
    borderRadius: 2,
    alignSelf: "center",
  },
  image: {
    width: 320,
    height: 280,
    marginBottom: 25,
    alignSelf: "center",
  },
  title: {
    textAlign: "center",
    fontSize: 20,
    fontWeight: "800",
    color: "#000",
    marginBottom: 40,
    letterSpacing: 0.5,
  },
});
