import { useDataWithCache } from "@/src/hooks/useDataWithCache";
import { saveToCache } from "@/src/utils/cacheManager";
import { showToast } from "@/src/utils/toastUtil";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { mutateWithQueue } from "../../api/dataService";
import { useAuth } from "../../context/AuthContext";
import { EditableRow } from "./EditableRow";
import { clearAllCache } from "@/src/utils/cacheManager";
import { clearOfflineQueue } from "@/src/network/offlineQueue";
import { useNavigation } from "@react-navigation/native";

export default function ProfileScreen() {
  const { user } = useAuth();
const navigation = useNavigation<any>();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const pincodeRegex = /^\d{6}$/;

  // Unique cache key for this user's profile
  const cacheKey = `profile_${user?.id}`;
  const endpoint = "/profile";

  // Use cache-aware data fetching for profile
  const { data: cachedProfile, refetch } = useDataWithCache<any>(endpoint, {
    cacheKey,
  });

  const [mobile, setMobile] = useState(user?.mobile || "");
  const [email, setEmail] = useState(user?.email || "");
  const [address, setAddress] = useState((user as any)?.address || "");
  const [pincode, setPincode] = useState((user as any)?.pincode || "");

  const [editField, setEditField] = useState<
    null | "mobile" | "email" | "address" | "pincode"
  >(null);

  const saveProfile = async () => {
    if (email && !emailRegex.test(email)) {
      showToast({
        type: "error",
        text1: "Invalid Email",
        text2: "Please enter a valid email address",
      });

      return;
    }

    if (pincode && !pincodeRegex.test(pincode)) {
      showToast({
        type: "error",
        text1: "Invalid Pincode",
        text2: "Pincode must be exactly 6 digits",
      });
      return;
    }

    try {
      // Optimistic cache update
      const updatedProfile = {
        ...(cachedProfile || {}),
        email,
        address,
        pincode,
      };
      await saveToCache(cacheKey, { data: updatedProfile });

      // Offline-safe mutation
      await mutateWithQueue(
        endpoint,
        {
          userId: String(user?.id),
          email: email || undefined,
          address: address || undefined,
          pincode: pincode || undefined,
        },
        "PUT",
        updatedProfile,
        cacheKey,
      );

      showToast({
        type: "success",
        text1: "Success",
        text2: "Profile updated successfully",
      });
      setEditField(null);
      refetch();
    } catch (err: any) {
      showToast({
        type: "error",
        text1: "Error",
        text2: err.response?.data?.error || "Update failed",
      });
    }
  };


const handleClearCache = async () => {
  Alert.alert(
    "Clear Local Data",
    "This will clear all cached data and reload last 30 days data from server. Continue?",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear",
        style: "destructive",
        onPress: async () => {
          // 1️⃣ Clear offline retry queue
          await clearOfflineQueue();

          // 2️⃣ Clear all cached data
          await clearAllCache();

          // 3️⃣ Restart flow (fresh activity)
          navigation.reset({
            index: 0,
            routes: [{ name: "Dashboard" }], // or Dashboard / Inventory
          });
        },
      },
    ],
  );
};


  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "android" ? "padding" : "padding"}
    >
      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>
        {/* BASIC INFO (READ ONLY) */}
        <View style={styles.card}>
          <InfoRow label="Full Name" value={user?.name} />
        </View>

        {/* CONTACT INFO */}
        <View style={styles.card}>
          <EditableRow
            label="Mobile Number (10 digits)"
            value={mobile}
            isEditing={editField === "mobile"}
            onEdit={() => {
              showToast({
                type: "info",
                text1: "Note",
                text2: "Mobile number cannot be changed currently.",
              });
            }}
            onChangeText={(text) => setMobile(text.replace(/[^0-9]/g, ""))}
            onSave={saveProfile}
            placeholder="Enter mobile number"
            keyboardType="number-pad"
            maxLength={10}
            cacheKey={cacheKey}
            endpoint={endpoint}
            field="mobile"
            userId={user?.id ?? ""}
          />

          <EditableRow
            label="Email Address"
            value={email}
            isEditing={editField === "email"}
            onEdit={() => setEditField("email")}
            onChangeText={setEmail}
            onSave={saveProfile}
            placeholder="Enter email address"
            keyboardType="email-address"
            cacheKey={cacheKey}
            endpoint={endpoint}
            field="email"
            userId={user?.id ?? ""}
          />
        </View>

        {/* ADDRESS & PINCODE */}
        <View style={styles.card}>
          <EditableRow
            label="Address"
            value={address}
            isEditing={editField === "address"}
            onEdit={() => setEditField("address")}
            onChangeText={setAddress}
            onSave={saveProfile}
            placeholder="Enter your address"
            multiline
            cacheKey={cacheKey}
            endpoint={endpoint}
            field="address"
            userId={user?.id ?? ""}
          />

          <EditableRow
            label="Pincode (6 digits)"
            value={pincode}
            isEditing={editField === "pincode"}
            onEdit={() => setEditField("pincode")}
            onChangeText={(text) => setPincode(text.replace(/[^0-9]/g, ""))}
            onSave={saveProfile}
            placeholder="Enter pincode"
            keyboardType="number-pad"
            maxLength={6}
            cacheKey={cacheKey}
            endpoint={endpoint}
            field="pincode"
            userId={user?.id ?? ""}
          />
        </View>
        <TouchableOpacity
  onPress={handleClearCache}
  style={{
    backgroundColor: "#EF4444",
    padding: 14,
    borderRadius: 10,
    marginTop: 20,
  }}
>
  <Text
    style={{
      color: "#fff",
      textAlign: "center",
      fontWeight: "700",
      fontSize: 16,
    }}
  >
    Clear Cache & Reload
  </Text>
</TouchableOpacity>

      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const InfoRow = ({ label, value }: { label: string; value?: string }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F2F5F9",
  },
  scroll: {
    padding: 16,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    elevation: 3,
  },
  infoRow: {
    marginBottom: 14,
  },
  infoLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 17,
    color: "#52555c",
  },
});
