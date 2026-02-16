/**
 * Comprehensive validation utilities for offline/online data consistency
 */

// Ingredient name standardization - always use Title Case
export function standardizeIngredientName(name: string): string {
  if (!name || typeof name !== "string") return "";

  return name
    .trim()
    .replace(/\s+/g, " ") // Replace multiple spaces with single space
    .replace(
      /\w\S*/g,
      (txt) => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase(),
    );
}

// Deduplicate array by key with case-insensitive ingredient names
export function deduplicateByKey<T>(
  array: T[],
  keyExtractor: (item: T) => any,
  nameExtractor?: (item: T) => string,
): T[] {
  if (!Array.isArray(array)) return [];

  const uniqueItems = new Map();

  array.forEach((item) => {
    if (!item) return;

    const key = keyExtractor(item);
    const name = nameExtractor ? nameExtractor(item) : "";

    // For ingredients, check both ID and standardized name
    const standardName = name ? standardizeIngredientName(name) : "";
    const existingKey = Array.from(uniqueItems.keys()).find((k) => {
      const existing = uniqueItems.get(k);
      if (nameExtractor && existing && standardName) {
        const existingName = standardizeIngredientName(nameExtractor(existing));
        return existingName === standardName;
      }
      return k === key;
    });

    if (!existingKey && key) {
      uniqueItems.set(key, item);
    }
  });

  return Array.from(uniqueItems.values());
}

// Validate data structure integrity
export function validateDataStructure(
  data: any,
  expectedFields: string[],
): boolean {
  if (!data || typeof data !== "object") return false;

  return expectedFields.every((field) => {
    const parts = field.split(".");
    let current = data;

    for (const part of parts) {
      if (current == null || !current.hasOwnProperty(part)) {
        return false;
      }
      current = current[part];
    }

    return true;
  });
}

// Safe number conversion with validation
export function safeNumber(value: any, defaultValue: number = 0): number {
  if (typeof value === "number" && !isNaN(value)) return value;
  if (typeof value === "string") {
    const parsed = parseFloat(value);
    return isNaN(parsed) ? defaultValue : parsed;
  }
  return defaultValue;
}

// Component mount safety wrapper
export function withMountSafety<T extends (...args: any[]) => any>(
  fn: T,
  isMountedRef: React.MutableRefObject<boolean>,
): T {
  return ((...args: any[]) => {
    if (isMountedRef.current) {
      return fn(...args);
    }
  }) as T;
}

// Cache key standardization
export function standardizeCacheKey(parts: (string | number)[]): string {
  return parts
    .map((part) =>
      String(part)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "_"),
    )
    .join("_");
}

// Data freshness check
export function isDataFresh(
  timestamp: string | Date,
  maxAgeMs: number = 5 * 60 * 1000,
): boolean {
  if (!timestamp) return false;

  const dataTime = new Date(timestamp).getTime();
  const now = Date.now();

  return now - dataTime <= maxAgeMs;
}

// Error categorization for better handling
export interface AppError {
  type: "network" | "validation" | "auth" | "system";
  message: string;
  recoverable: boolean;
  context?: any;
}

export function categorizeError(error: any): AppError {
  if (!error) {
    return {
      type: "system",
      message: "Unknown error occurred",
      recoverable: false,
    };
  }

  // Network errors
  if (error.code === "NETWORK_ERROR" || error.message?.includes("Network")) {
    return {
      type: "network",
      message: "Connection failed. Data saved offline.",
      recoverable: true,
      context: { offline: true },
    };
  }

  // Authentication errors
  if (error.response?.status === 401 || error.message?.includes("auth")) {
    return {
      type: "auth",
      message: "Session expired. Please log in again.",
      recoverable: false,
    };
  }

  // Validation errors
  if (error.response?.status >= 400 && error.response?.status < 500) {
    return {
      type: "validation",
      message: error.response?.data?.message || "Invalid data provided",
      recoverable: true,
    };
  }

  // System errors
  return {
    type: "system",
    message: error.message || "An unexpected error occurred",
    recoverable: false,
    context: error,
  };
}
