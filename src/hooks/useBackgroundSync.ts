// import { useEffect } from "react";
// import NetInfo from "@react-native-community/netinfo";
// import { processQueue } from "@/src/utils/syncQueue";
// import { processOfflineQueue } from "@/src/api/dataService";

// export function useBackgroundSync() {
//   useEffect(() => {
//     const unsubscribe = NetInfo.addEventListener(async (state) => {
//       const online = state.isConnected && state.isInternetReachable !== false;

//       if (online) {
//         console.log("🔄 Device came online, processing queues...");

//         try {
//           // Process both queue systems
//           await Promise.all([
//             processQueue(), // Original sync queue
//             processOfflineQueue(), // New offline queue with cache updates
//           ]);

//           console.log("✅ Background sync completed");
//         } catch (e) {
//           console.log("❌ Background sync failed:", e);
//         }
//       }
//     });

//     return () => unsubscribe();
//   }, []);
// }
import { API } from "@/src/api/api";
import { retryQueue } from "@/src/network/offlineQueue";
import { processQueue } from "@/src/utils/syncQueue";
import NetInfo from "@react-native-community/netinfo";
import { useEffect } from "react";

export function useBackgroundSync() {
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(async (state) => {
      const online = state.isConnected && state.isInternetReachable !== false;

      if (online) {
        console.log("🔄 Device came online, processing queues...");

        try {
          // Process both queue systems (safe version)
          await processQueue(); // Original sync queue

          // Simple retry of offline queue without complex cache updates
          await retryQueue(async (data) => {
            return await API.request({
              url: data.endpoint,
              method: data.method,
              data: data.payload,
            });
          });

          console.log("✅ Background sync completed");
        } catch (e) {
          console.log("❌ Background sync failed:", e);
        }
      }
    });

    return () => unsubscribe();
  }, []);
}
