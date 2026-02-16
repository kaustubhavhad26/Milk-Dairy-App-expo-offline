import NetInfo from "@react-native-community/netinfo";
import { NetworkPolicy } from "./NetworkPolicy";

export async function resolveNetwork(
  policy: NetworkPolicy = NetworkPolicy.MOBILE_FIRST, // ✅ DEFAULT
) {
  const state = await NetInfo.fetch();

  if (!state.isConnected || !state.isInternetReachable) {
    return { canSend: false, reason: "No internet connection" };
  }

  // 🔵 WIFI FIRST (load cell screens)
  if (policy === NetworkPolicy.WIFI_FIRST) {
    if (state.type === "wifi") {
      return { canSend: true, using: "WIFI" };
    }

    // allow mobile fallback
    return { canSend: true, using: "MOBILE_FALLBACK" };
  }

  // 🟢 MOBILE FIRST (DEFAULT for entire app)
  // ✅ FIX: Allow both mobile AND WiFi connections!
  if (policy === NetworkPolicy.MOBILE_FIRST) {
    if (state.type === "cellular" || state.type === "wifi") {
      return { canSend: true, using: state.type.toUpperCase() };
    }

    // For other connection types (ethernet, etc.), still allow
    if (state.isConnected && state.isInternetReachable) {
      return { canSend: true, using: state.type || "UNKNOWN" };
    }

    return {
      canSend: false,
      reason: "Please enable mobile data or WiFi",
    };
  }

  // Fallback for any other policy
  return { canSend: true, using: state.type || "UNKNOWN" };
}
