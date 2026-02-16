// import { useNavigation } from "@react-navigation/native";
// import React, { useState } from "react";
// import {
//   Keyboard,
//   KeyboardAvoidingView,
//   Platform,
//   StyleSheet,
//   Text,
//   TouchableOpacity,
//   View,
// } from "react-native";
// import InputField from "../../components/InputField";
// import { useAuth } from "../../context/AuthContext";
// import { showToast } from "../../utils/toastUtil";

// export default function RegisterScreen() {
//   const { register } = useAuth();
//   const navigation = useNavigation<any>();

//   const [name, setName] = useState("");
//   const [mobile, setMobile] = useState("");
//   const [email, setEmail] = useState("");
//   const [password, setPassword] = useState("");

//   // Validation regex
//   const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
//   const mobileRegex = /^\d{10}$/;
//   const passwordRegex =
//     /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

//   const submit = async () => {
//     Keyboard.dismiss();

//     // Required fields validation
//     if (!name || !mobile || !password) {
//       showToast({
//         type: "error",
//         text1: "Missing fields",
//         text2: "Please fill all required fields",
//       });
//       return;
//     }

//     // Mobile validation
//     if (!mobileRegex.test(mobile)) {
//       showToast({
//         type: "error",
//         text1: "Invalid Mobile Number",
//         text2: "Mobile number must be exactly 10 digits",
//       });
//       return;
//     }

//     // Email validation (optional but must be valid if provided)
//     if (email && !emailRegex.test(email)) {
//       showToast({
//         type: "error",
//         text1: "Invalid Email",
//         text2: "Please enter a valid email address",
//       });
//       return;
//     }

//     // Password validation
//     if (!passwordRegex.test(password)) {
//       showToast({
//         type: "error",
//         text1: "Weak Password",
//         text2:
//           "Password must be at least 8 characters with:\n• Uppercase letter (A-Z)\n• Lowercase letter (a-z)\n• Number (0-9)\n• Special character (@$!%*?&)",
//       });
//       return;
//     }

//     try {
//       console.log("register called with:", name, mobile, password, email);
//       await register(name, mobile, password, email);

//       showToast({ type: "success", text1: "Account created successfully!" });

//       // Navigate to login screen after successful registration
//       setTimeout(() => {
//         navigation.navigate("Login");
//       }, 1500);
//     } catch (err: any) {
//       showToast({
//         type: "error",
//         text1: "Register failed",
//         text2: err.response?.data?.error || err.message,
//       });
//     }
//   };

//   return (
//     <KeyboardAvoidingView
//       style={styles.container}
//       behavior={Platform.OS === "android" ? "padding" : "padding"}
//     >
//       <View style={styles.card}>
//         <Text style={styles.title}>Create Account</Text>
//         <Text style={styles.subtitle}>Sign up to get started</Text>

//         <InputField
//           label="Full Name *"
//           placeholder="Enter your full name"
//           value={name}
//           onChangeText={setName}
//         />

//         <InputField
//           label="Mobile Number *"
//           placeholder="Enter 10 digit mobile number"
//           value={mobile}
//           onChangeText={(text) => setMobile(text.replace(/[^0-9]/g, ""))}
//           keyboardType="number-pad"
//           maxLength={10}
//         />

//         <InputField
//           label="Email Address (Optional)"
//           placeholder="Enter your email address"
//           value={email}
//           onChangeText={setEmail}
//           keyboardType="email-address"
//           autoCapitalize="none"
//         />

//         <InputField
//           label="Password *"
//           placeholder="Enter password (min 8 characters)"
//           value={password}
//           onChangeText={setPassword}
//           secureTextEntry
//         />

//         <Text style={styles.helpText}>
//           Password must include: uppercase, lowercase, number & special
//           character
//         </Text>

//         <TouchableOpacity style={styles.button} onPress={submit}>
//           <Text style={styles.buttonText}>Register</Text>
//         </TouchableOpacity>

//         <TouchableOpacity onPress={() => navigation.navigate("Login")}>
//           <Text style={styles.link}>
//             Already have an account? <Text style={styles.linkBold}>Login</Text>
//           </Text>
//         </TouchableOpacity>
//       </View>
//     </KeyboardAvoidingView>
//   );
// }

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: "#F2F5F9",
//     justifyContent: "center",
//     padding: 20,
//   },
//   card: {
//     backgroundColor: "#fff",
//     borderRadius: 16,
//     padding: 24,
//     elevation: 4,
//   },
//   title: {
//     fontSize: 26,
//     fontWeight: "700",
//     textAlign: "center",
//     marginBottom: 6,
//     color: "#000",
//   },
//   subtitle: {
//     fontSize: 14,
//     color: "#666",
//     textAlign: "center",
//     marginBottom: 20,
//   },
//   helpText: {
//     fontSize: 12,
//     color: "#666",
//     marginBottom: 10,
//     marginTop: -8,
//   },
//   button: {
//     backgroundColor: "#4F46E5",
//     paddingVertical: 14,
//     borderRadius: 10,
//     alignItems: "center",
//     marginTop: 10,
//   },
//   buttonText: {
//     color: "#fff",
//     fontSize: 16,
//     fontWeight: "600",
//   },
//   link: {
//     textAlign: "center",
//     marginTop: 16,
//     color: "#555",
//   },
//   linkBold: {
//     color: "#4F46E5",
//     fontWeight: "600",
//   },
// });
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

export default function RegisterScreen() {
  const { register } = useAuth();
  const navigation = useNavigation<any>();

  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Validation regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const mobileRegex = /^\d{10}$/;
  const passwordRegex =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

  const submit = async () => {
    Keyboard.dismiss();

    // Required fields validation
    if (!name || !mobile || !password) {
      showToast({
        type: "error",
        text1: "Missing fields",
        text2: "Please fill all required fields",
      });
      return;
    }

    // Mobile validation
    if (!mobileRegex.test(mobile)) {
      showToast({
        type: "error",
        text1: "Invalid Mobile Number",
        text2: "Mobile number must be exactly 10 digits",
      });
      return;
    }

    // Email validation (optional but must be valid if provided)
    if (email && !emailRegex.test(email)) {
      showToast({
        type: "error",
        text1: "Invalid Email",
        text2: "Please enter a valid email address",
      });
      return;
    }

    // Password validation
    if (!passwordRegex.test(password)) {
      showToast({
        type: "error",
        text1: "Weak Password",
        text2:
          "Password must be at least 8 characters with:\n• Uppercase letter (A-Z)\n• Lowercase letter (a-z)\n• Number (0-9)\n• Special character (@$!%*?&)",
      });
      return;
    }

    try {
      console.log("register called with:", name, mobile, password, email);
      await register(name, mobile, password, email);

      showToast({ type: "success", text1: "Account created successfully!" });

      // Navigate to login screen after successful registration
      setTimeout(() => {
        navigation.navigate("Login");
      }, 1500);
    } catch (err: any) {
      showToast({
        type: "error",
        text1: "Register failed",
        text2: err.response?.data?.error || err.message,
      });
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "android" ? "padding" : "padding"}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>Sign up to get started</Text>

        <InputField
          label="Full Name *"
          placeholder="Enter your full name"
          value={name}
          onChangeText={setName}
        />

        <InputField
          label="Mobile Number *"
          placeholder="Enter 10 digit mobile number"
          value={mobile}
          onChangeText={(text) => setMobile(text.replace(/[^0-9]/g, ""))}
          keyboardType="number-pad"
          maxLength={10}
        />

        <InputField
          label="Email Address (Optional)"
          placeholder="Enter your email address"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <View style={styles.passwordContainer}>
          <View style={styles.passwordFieldContainer}>
            {password && <Text style={styles.passwordLabel}>Password *</Text>}
            <TextInput
              placeholder="Enter password (min 8 characters)"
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
        <Text style={styles.helpText}>
          Password must include: uppercase, lowercase, number & special
          character
        </Text>

        <TouchableOpacity style={styles.button} onPress={submit}>
          <Text style={styles.buttonText}>Register</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate("Login")}>
          <Text style={styles.link}>
            Already have an account? <Text style={styles.linkBold}>Login</Text>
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
  helpText: {
    fontSize: 12,
    color: "#666",
    marginBottom: 10,
    marginTop: -8,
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
