import { NativeModules, Platform } from "react-native";

// Safely extract DualNetworking module with null check
const DualNetworkingModule = NativeModules.DualNetworking || null;

/**
 * Wrapper for DualNetworking native module calls
 * Provides graceful fallback when native module is not available
 */
export const DualNetworkingWrapper = {
  /**
   * Check if DualNetworking module is available
   */
  isAvailable: (): boolean => {
    return DualNetworkingModule !== null;
  },

  /**
   * Safely connect to device WiFi
   * Returns a promise that resolves/rejects appropriately
   */
  connectToDeviceWifi: async (ssid: string, password: string): Promise<string> => {
    if (!DualNetworkingModule) {
      const errorMsg =
        Platform.OS === "web"
          ? "WiFi connection not available on web platform"
          : "DualNetworking native module not initialized. Please rebuild the app with native code support.";
      console.warn("ℹ️ WiFi Connection Warning:", errorMsg);
      throw new Error(errorMsg);
    }

    return new Promise((resolve, reject) => {
      try {
        DualNetworkingModule.connectToDeviceWifi(ssid, password, (err: any, result: any) => {
          if (err) {
            reject(new Error(err));
          } else {
            resolve(result);
          }
        });
      } catch (error) {
        reject(error);
      }
    });
  },

  /**
   * Safely fetch weight from device
   */
  fetchWeight: async (urlString: string): Promise<string> => {
    if (!DualNetworkingModule) {
      throw new Error("DualNetworking native module not initialized");
    }

    return new Promise((resolve, reject) => {
      try {
        DualNetworkingModule.fetchWeight(urlString, (err: any, result: any) => {
          if (err) {
            reject(new Error(err));
          } else {
            resolve(result);
          }
        });
      } catch (error) {
        reject(error);
      }
    });
  },

  /**
   * Safely switch back to internet
   */
  switchBackToInternet: async (): Promise<string> => {
    if (!DualNetworkingModule) {
      console.warn("ℹ️ DualNetworking: Native module not available, skipping switchBackToInternet");
      return "Web environment - no network switching needed";
    }

    return new Promise((resolve, reject) => {
      try {
        DualNetworkingModule.switchBackToInternet((err: any, result: any) => {
          if (err) {
            reject(new Error(err));
          } else {
            resolve(result);
          }
        });
      } catch (error) {
        reject(error);
      }
    });
  },

  /**
   * Safely upload data to device
   */
  uploadData: async (url: string, payload: any): Promise<string> => {
    if (!DualNetworkingModule) {
      throw new Error("DualNetworking native module not initialized");
    }

    return new Promise((resolve, reject) => {
      try {
        DualNetworkingModule.uploadData(url, payload, (err: any, result: any) => {
          if (err) {
            reject(new Error(err));
          } else {
            resolve(result);
          }
        });
      } catch (error) {
        reject(error);
      }
    });
  },
};

export default DualNetworkingWrapper;
