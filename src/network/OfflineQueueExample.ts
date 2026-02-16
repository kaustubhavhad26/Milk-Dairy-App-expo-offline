/**
 * Network Recovery & Auto-Sync Example
 * Shows how offline queue automatically syncs when network returns
 */

import NetInfo from "@react-native-community/netinfo";
import { useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus } from "react-native";
import dataService from "../api/dataService";
import { startNetworkListener } from "./NetworkListener";
import { getQueue, removeFromQueue, retryQueue } from "./offlineQueue";

/**
 * Setup in your App component or root provider
 * This enables automatic sync when network reconnects
 */
export function setupNetworkRecovery() {
  // Start listening for network changes
  const unsubscribe = startNetworkListener(async () => {
    console.log("🔄 Network reconnected! Syncing queued requests...");

    try {
      // Automatically retry all queued requests
      await retryQueue(async (data) => {
        return await dataService.mutateWithQueue(
          data.endpoint,
          data.payload,
          data.method,
        );
      });

      console.log("✅ All queued requests synced successfully");
    } catch (error) {
      console.error("❌ Some requests failed during sync:", error);
      // User will see retry option or notification
    }
  });

  return unsubscribe; // Call this on app unmount
}

/**
 * Example: Complete Network Recovery Flow
 */

// 1. USER IS OFFLINE & ADDS AN ITEM
// ✅ Request gets queued automatically
// ✅ Optimistic update shows immediately to user
// ✅ No error shown (transparent)

// 2. USER TURNS ON INTERNET
// ✅ Network listener detects connection
// ✅ Automatically retries all queued requests
// ✅ Backend receives: { name: 'Feed', userId: 123 }
// ✅ Backend processes normally
// ✅ Response stored in cache

// 3. USER SEES THE RESULT
// ✅ Data updates appear on screen
// ✅ Success notification (if desired)
// ✅ List automatically refreshes

/**
 * Manual Recovery Example (if auto doesn't work)
 */
export async function manualSyncOfflineQueue() {
  const queue = await getQueue();
  console.log(`Syncing ${queue.length} pending requests...`);

  // Attempt to sync each
  for (const item of queue) {
    try {
      await dataService.mutateWithQueue(
        item.endpoint,
        item.payload,
        item.method,
      );
      console.log(`✅ Synced: ${item.endpoint}`);
    } catch (error) {
      console.error(`❌ Failed: ${item.endpoint}`, error);
      // Item stays in queue for next retry
    }
  }
}

/**
 * Status Indicators for User
 */

// Show user there are pending syncs
export function usePendingSyncCount() {
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const checkQueue = async () => {
      const queue = await getQueue();
      setPending(queue.length);
    };

    checkQueue();
    const interval = setInterval(checkQueue, 2000);

    return () => clearInterval(interval);
  }, []);

  return pending;
}

// Usage in UI:
// export function SyncIndicator() {
//   const pending = usePendingSyncCount();

//   if (pending === 0) return null;

//   return (
//     <View >
//       <Text>⏳ {pending} item(s) waiting to sync</Text>
//     </View>
//   );
// }

/**
 * Complete Integration Example for App Component
 */
export function AppWithNetworkRecovery() {
  const appState = useRef(AppState.currentState);
  const networkUnsubscribe = useRef<() => void | undefined>(undefined);

  const handleAppState = async (nextAppState: AppStateStatus) => {
    if (
      appState.current.match(/inactive|background/) &&
      nextAppState === "active"
    ) {
      // App came to foreground
      console.log("📱 App resumed - checking for syncs needed");

      // Trigger manual check if auto didn't work
      await manualSyncOfflineQueue();
    }

    appState.current = nextAppState;
  };

  useEffect(() => {
    // Setup network recovery on app start
    networkUnsubscribe.current = setupNetworkRecovery();

    // Also check when app comes to foreground
    const subscription = AppState.addEventListener("change", handleAppState);

    return () => {
      subscription.remove();
      networkUnsubscribe.current?.();
    };
  }, []);

  return null; // Your app content here
}

/**
 * Advanced: Custom Retry Strategy
 */
export async function advancedRetryStrategy() {
  const queue = await getQueue();

  // Separate urgent and non-urgent
  const urgent = queue.filter((item) => {
    // High-priority endpoints
    return ["/milk-production", "/health-alert"].includes(item.endpoint);
  });

  const nonUrgent = queue.filter((item) => {
    return !urgent.includes(item);
  });

  // Sync urgent first
  for (const item of urgent) {
    try {
      await dataService.mutateWithQueue(
        item.endpoint,
        item.payload,
        item.method,
      );
      await removeFromQueue(item.id);
    } catch (error) {
      console.error("Failed to sync urgent:", item.endpoint);
      // Retry again soon
    }
  }

  // Then non-urgent (can spread over time)
  for (const item of nonUrgent) {
    try {
      await new Promise((r) => setTimeout(r, 500)); // Stagger requests
      await dataService.mutateWithQueue(
        item.endpoint,
        item.payload,
        item.method,
      );
      await removeFromQueue(item.id);
    } catch (error) {
      console.error("Failed to sync:", item.endpoint);
    }
  }
}

/**
 * Debug: View all pending requests
 */
export async function debugOfflineQueue() {
  const network = await NetInfo.fetch();
  const queue = await getQueue();

  console.group("📊 Offline Queue Status");
  console.log("Internet Connected:", network.isConnected);
  console.log("Internet Reachable:", network.isInternetReachable);
  console.log("Network Type:", network.type);
  console.log("\nPending Requests:");

  queue.forEach((item, idx) => {
    console.log(
      `${idx + 1}. ${item.method} ${item.endpoint}`,
      `(${new Date(item.createdAt).toLocaleTimeString()})`,
    );
    console.log("  Payload:", item.payload);
  });

  console.log(`\nTotal: ${queue.length} pending`);
  console.groupEnd();
}
