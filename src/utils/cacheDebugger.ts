import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCacheStats, cleanOldCacheEntries } from './enhancedCacheManager';
import { getCacheCleanupStatus, forceRunCleanup } from './cacheCleanupService';

/**
 * Debugging utility for monitoring and managing the enhanced cache system
 * Useful for development and troubleshooting
 */

export interface CacheDebugInfo {
  generalStats: {
    totalEntries: number;
    totalSize: string;
    oldestEntry: Date | null;
    newestEntry: Date | null;
  };
  cleanupStatus: {
    isRunning: boolean;
    lastCleanup: Date | null;
    nextCleanup: Date | null;
  };
  keyBreakdown: {
    animals: number;
    ingredients: number;
    rations: number;
    milk: number;
    other: number;
  };
  sizeByType: {
    [key: string]: {
      count: number;
      estimatedSize: number;
    };
  };
  recentEntries: Array<{
    key: string;
    age: string;
    size: number;
  }>;
}

/**
 * Get comprehensive cache debug information
 */
export async function getCacheDebugInfo(): Promise<CacheDebugInfo> {
  try {
    const [generalStats, cleanupStatus, allKeys] = await Promise.all([
      getCacheStats(),
      getCacheCleanupStatus(),
      AsyncStorage.getAllKeys()
    ]);

    // Filter cache-related keys
    const cacheKeys = allKeys.filter(key => 
      key.startsWith('CACHE_') || 
      key.startsWith('CACHE_TS_') || 
      key.startsWith('CACHE_META_')
    );

    // Categorize keys
    const keyBreakdown = {
      animals: 0,
      ingredients: 0,
      rations: 0,
      milk: 0,
      other: 0,
    };

    const sizeByType: CacheDebugInfo['sizeByType'] = {};
    const recentEntries: CacheDebugInfo['recentEntries'] = [];

    // Analyze each cache entry
    for (const key of cacheKeys) {
      if (key.startsWith('CACHE_TS_')) continue; // Skip timestamp keys
      if (key.startsWith('CACHE_META_')) continue; // Skip metadata keys

      try {
        const value = await AsyncStorage.getItem(key);
        const timestampKey = key.replace('CACHE_', 'CACHE_TS_');
        const timestamp = await AsyncStorage.getItem(timestampKey);

        if (value && timestamp) {
          const size = value.length;
          const age = Date.now() - parseInt(timestamp, 10);
          const ageString = formatAge(age);

          // Categorize by key pattern
          const cleanKey = key.replace('CACHE_', '');
          let category = 'other';
          
          if (cleanKey.includes('animal')) category = 'animals';
          else if (cleanKey.includes('ingredient')) category = 'ingredients';
          else if (cleanKey.includes('ration')) category = 'rations';
          else if (cleanKey.includes('milk')) category = 'milk';

          keyBreakdown[category as keyof typeof keyBreakdown]++;

          // Track by type
          if (!sizeByType[category]) {
            sizeByType[category] = { count: 0, estimatedSize: 0 };
          }
          sizeByType[category].count++;
          sizeByType[category].estimatedSize += size;

          // Add to recent entries (last 10)
          recentEntries.push({
            key: cleanKey,
            age: ageString,
            size,
          });
        }
      } catch (error) {
        console.warn('Error analyzing cache key:', key, error);
      }
    }

    // Sort recent entries by size (largest first)
    recentEntries.sort((a, b) => b.size - a.size);
    const topEntries = recentEntries.slice(0, 10);

    return {
      generalStats,
      cleanupStatus,
      keyBreakdown,
      sizeByType,
      recentEntries: topEntries,
    };

  } catch (error) {
    console.error('Error getting cache debug info:', error);
    throw error;
  }
}

/**
 * Print formatted cache debug info to console
 */
export async function printCacheDebugInfo(): Promise<void> {
  try {
    const info = await getCacheDebugInfo();

    console.log('\n🔍 ===== CACHE DEBUG INFO =====');
    console.log('📊 General Stats:');
    console.log(`   Total Entries: ${info.generalStats.totalEntries}`);
    console.log(`   Total Size: ${info.generalStats.totalSize}`);
    console.log(`   Oldest Entry: ${info.generalStats.oldestEntry?.toLocaleString() || 'None'}`);
    console.log(`   Newest Entry: ${info.generalStats.newestEntry?.toLocaleString() || 'None'}`);

    console.log('\n🧹 Cleanup Status:');
    console.log(`   Service Running: ${info.cleanupStatus.isRunning}`);
    console.log(`   Last Cleanup: ${info.cleanupStatus.lastCleanup?.toLocaleString() || 'Never'}`);
    console.log(`   Next Cleanup: ${info.cleanupStatus.nextCleanup?.toLocaleString() || 'Not scheduled'}`);

    console.log('\n📈 Key Breakdown:');
    console.log(`   Animals: ${info.keyBreakdown.animals}`);
    console.log(`   Ingredients: ${info.keyBreakdown.ingredients}`);
    console.log(`   Rations: ${info.keyBreakdown.rations}`);
    console.log(`   Milk: ${info.keyBreakdown.milk}`);
    console.log(`   Other: ${info.keyBreakdown.other}`);

    console.log('\n💾 Size by Type:');
    Object.entries(info.sizeByType).forEach(([type, data]) => {
      console.log(`   ${type}: ${data.count} entries, ${(data.estimatedSize / 1024).toFixed(1)} KB`);
    });

    console.log('\n📋 Largest Cache Entries:');
    info.recentEntries.forEach((entry, index) => {
      console.log(`   ${index + 1}. ${entry.key} (${(entry.size / 1024).toFixed(1)} KB, ${entry.age})`);
    });

    console.log('================================\n');

  } catch (error) {
    console.error('Error printing cache debug info:', error);
  }
}

/**
 * Clear all cache data (for testing/debugging)
 */
export async function clearAllCacheData(): Promise<void> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const cacheKeys = allKeys.filter(key => 
      key.startsWith('CACHE_') || 
      key.startsWith('CACHE_TS_') || 
      key.startsWith('CACHE_META_')
    );

    if (cacheKeys.length > 0) {
      await AsyncStorage.multiRemove(cacheKeys);
      console.log(`🗑️ Cleared ${cacheKeys.length} cache entries`);
    } else {
      console.log('🗑️ No cache entries to clear');
    }
  } catch (error) {
    console.error('Error clearing cache data:', error);
    throw error;
  }
}

/**
 * Run cache maintenance tasks
 */
export async function runCacheMaintenance(): Promise<{
  cleanupResult: { deleted: number; kept: number } | null;
  finalStats: any;
}> {
  try {
    console.log('🔧 Running cache maintenance...');

    // Force cleanup old entries
    const cleanupResult = await forceRunCleanup();
    
    // Get final stats
    const finalStats = await getCacheStats();

    console.log('✅ Cache maintenance completed');
    return { cleanupResult, finalStats };

  } catch (error) {
    console.error('Error running cache maintenance:', error);
    throw error;
  }
}

/**
 * Validate cache integrity
 */
export async function validateCacheIntegrity(): Promise<{
  valid: boolean;
  issues: string[];
  totalChecked: number;
}> {
  const issues: string[] = [];
  let totalChecked = 0;

  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const dataKeys = allKeys.filter(key => key.startsWith('CACHE_') && 
      !key.startsWith('CACHE_TS_') && 
      !key.startsWith('CACHE_META_'));

    for (const dataKey of dataKeys) {
      totalChecked++;
      
      const timestampKey = dataKey.replace('CACHE_', 'CACHE_TS_');
      const metaKey = dataKey.replace('CACHE_', 'CACHE_META_');

      // Check if timestamp exists
      const timestamp = await AsyncStorage.getItem(timestampKey);
      if (!timestamp) {
        issues.push(`Missing timestamp for ${dataKey}`);
      }

      // Check if data is valid JSON
      try {
        const data = await AsyncStorage.getItem(dataKey);
        if (data) {
          JSON.parse(data);
        }
      } catch {
        issues.push(`Invalid JSON in ${dataKey}`);
      }

      // Check metadata (optional)
      try {
        const meta = await AsyncStorage.getItem(metaKey);
        if (meta) {
          JSON.parse(meta);
        }
      } catch {
        issues.push(`Invalid metadata JSON in ${metaKey}`);
      }
    }

    const valid = issues.length === 0;
    
    console.log(`🔍 Cache integrity check: ${valid ? 'PASSED' : 'FAILED'}`);
    if (issues.length > 0) {
      console.log(`Issues found: ${issues.length}`);
      issues.forEach(issue => console.log(`  - ${issue}`));
    }

    return { valid, issues, totalChecked };

  } catch (error) {
    console.error('Error validating cache integrity:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return { valid: false, issues: ['Validation error: ' + errorMessage], totalChecked };
  }
}

/**
 * Helper function to format age in human-readable format
 */
function formatAge(ageMs: number): string {
  const ageMinutes = ageMs / (1000 * 60);
  
  if (ageMinutes < 60) {
    return `${Math.round(ageMinutes)}m`;
  }
  
  const ageHours = ageMinutes / 60;
  if (ageHours < 24) {
    return `${Math.round(ageHours)}h`;
  }
  
  const ageDays = ageHours / 24;
  return `${Math.round(ageDays)}d`;
}

/**
 * Export debug functions for easy console access
 */
export const CacheDebugger = {
  info: getCacheDebugInfo,
  print: printCacheDebugInfo,
  clear: clearAllCacheData,
  maintenance: runCacheMaintenance,
  validate: validateCacheIntegrity,
};

// Make it available globally for debugging (development only)
if (__DEV__) {
  (globalThis as any).CacheDebugger = CacheDebugger;
}