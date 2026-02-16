
import { Feather } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import React, { useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import InputField from "../../components/InputField";
import { useAuth } from "../../context/AuthContext";
import { showToast } from "../../utils/toastUtil";

export default function LoginScreen() {
  const SCREEN_NAME = "LoginScreen";

  const { login } = useAuth();
  const navigation = useNavigation<any>();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const submit = async () => {
    Keyboard.dismiss();

    if (!username || !password) {
      showToast({
        type: "error",
        text1: "Missing fields",
        text2: "Please enter email or mobile number and password",
      });
      return;
    }

    // ✅ LOGIN
    try {
      console.log("login called with:", username, password);
      await login(username, password);
      showToast({ type: "success", text1: "Logged in successfully!" });
    } catch (err: any) {
      // Check both error and message fields
      showToast({
        type: "error",
        text1: "Login failed",
        text2: err?.message || "An error occurred during login",
      });
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "android" ? "padding" : "padding"}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Welcome Back</Text>
        <Text style={styles.subtitle}>Login with email or mobile number</Text>

        <InputField
          label="Email or Mobile Number"
          placeholder="Enter your email or mobile number"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
        />

        {/* <View style={styles.passwordContainer}>
          <InputField
            label="Password"
            placeholder="Enter your password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            style={styles.passwordInput}
          />
          <TouchableOpacity
            style={styles.eyeButton}
            onPress={() => setShowPassword(!showPassword)}
          >
            <Feather
              name={showPassword ? "eye-off" : "eye"}
              size={20}
              color="#666"
            />
          </TouchableOpacity>
        </View> */}

        <View style={styles.passwordContainer}>
          <View style={styles.passwordFieldContainer}>
            <Text style={styles.passwordLabel}>Password</Text>
            <TextInput
              placeholder="Enter your password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              style={styles.passwordInput}
              placeholderTextColor="#999"
            />
            <TouchableOpacity
              style={styles.eyeButton}
              onPress={() => setShowPassword(!showPassword)}
            >
              <Feather
                name={showPassword ? "eye-off" : "eye"}
                size={20}
                color="#666"
              />
            </TouchableOpacity>
          </View>
        </View>
        <TouchableOpacity style={styles.button} onPress={submit}>
          <Text style={styles.buttonText}>Login</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate("Register")}>
          <Text style={styles.link}>
            Don&apos;t have an account?{" "}
            <Text style={styles.linkBold}>Register</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F2F5F9",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 24,
    elevation: 4,
  },
  title: {
    fontSize: 26,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 6,
    color: "#000",
  },
  subtitle: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginBottom: 20,
  },
  passwordContainer: {
    marginVertical: 10,
  },
  passwordFieldContainer: {
    position: "relative",
  },
  passwordLabel: {
    fontSize: 16,
    marginBottom: 6,
    color: "#000",
    fontWeight: "500",
  },
  passwordInput: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    padding: 12,
    paddingRight: 50,
    backgroundColor: "#fff",
    fontSize: 16,
    color: "#111827",
  },

  eyeButton: {
    position: "absolute",
    right: 15,
    top: 45, // Adjust based on your InputField label height
    padding: 5,
    zIndex: 1,
  },
  button: {
    backgroundColor: "#4F46E5",
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 10,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  link: {
    textAlign: "center",
    marginTop: 16,
    color: "#555",
  },
  linkBold: {
    color: "#4F46E5",
    fontWeight: "600",
  },
});
