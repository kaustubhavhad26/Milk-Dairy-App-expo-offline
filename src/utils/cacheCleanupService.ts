import { cleanOldCacheEntries, getCacheStats } from '../utils/enhancedCacheManager';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CLEANUP_INTERVAL_KEY = 'CACHE_CLEANUP_LAST_RUN';
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000; // Run once per day
const INIT_DELAY_MS = 5 * 60 * 1000; // Wait 5 minutes after app start

let cleanupInterval: ReturnType<typeof setInterval> | null = null;

/**
 * Background cache cleanup service
 * Automatically cleans old cache entries (30+ days) on a daily basis
 */
export class CacheCleanupService {
  private static instance: CacheCleanupService;
  private isRunning = false;
  private lastCleanup: number | null = null;

  private constructor() {}

  static getInstance(): CacheCleanupService {
    if (!CacheCleanupService.instance) {
      CacheCleanupService.instance = new CacheCleanupService();
    }
    return CacheCleanupService.instance;
  }

  /**
   * Start the background cleanup service
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('🧹 Cache cleanup service already running');
      return;
    }

    console.log('🚀 Starting cache cleanup service...');
    this.isRunning = true;

    try {
      // Load last cleanup time
      const lastCleanupStr = await AsyncStorage.getItem(CLEANUP_INTERVAL_KEY);
      this.lastCleanup = lastCleanupStr ? parseInt(lastCleanupStr, 10) : null;

      // Check if we need to run cleanup immediately
      const now = Date.now();
      const shouldRunNow = !this.lastCleanup || (now - this.lastCleanup) > CLEANUP_INTERVAL_MS;

      if (shouldRunNow) {
        // Schedule immediate cleanup after initial delay
        setTimeout(() => {
          this.runCleanup();
        }, INIT_DELAY_MS);
      } else {
        console.log('🕒 Cache cleanup not needed yet, next run in', 
          Math.round((CLEANUP_INTERVAL_MS - (now - this.lastCleanup!)) / (1000 * 60 * 60)), 'hours');
      }

      // Schedule periodic cleanup
      cleanupInterval = setInterval(() => {
        this.runCleanup();
      }, CLEANUP_INTERVAL_MS);

      console.log('✅ Cache cleanup service started');
    } catch (error) {
      console.error('❌ Failed to start cache cleanup service:', error);
      this.isRunning = false;
    }
  }

  /**
   * Stop the background cleanup service
   */
  stop(): void {
    if (cleanupInterval) {
      clearInterval(cleanupInterval);
      cleanupInterval = null;
    }
    this.isRunning = false;
    console.log('🛑 Cache cleanup service stopped');
  }

  /**
   * Run cache cleanup manually
   */
  async runCleanup(force: boolean = false): Promise<{ deleted: number; kept: number } | null> {
    try {
      const now = Date.now();
      
      // Check if enough time has passed since last cleanup
      if (!force && this.lastCleanup && (now - this.lastCleanup) < CLEANUP_INTERVAL_MS) {
        console.log('⏭️ Skipping cleanup - not enough time elapsed');
        return null;
      }

      console.log('🧹 Running cache cleanup...');
      
      // Get stats before cleanup
      const statsBefore = await getCacheStats();
      console.log('📊 Cache stats before cleanup:', statsBefore);

      // Run the cleanup
      const result = await cleanOldCacheEntries();
      
      // Get stats after cleanup
      const statsAfter = await getCacheStats();
      console.log('📊 Cache stats after cleanup:', statsAfter);

      // Update last cleanup time
      this.lastCleanup = now;
      await AsyncStorage.setItem(CLEANUP_INTERVAL_KEY, now.toString());

      console.log(`✅ Cache cleanup completed: ${result.deleted} deleted, ${result.kept} kept`);
      
      return result;
    } catch (error) {
      console.error('❌ Cache cleanup error:', error);
      return null;
    }
  }

  /**
   * Get service status
   */
  getStatus(): {
    isRunning: boolean;
    lastCleanup: Date | null;
    nextCleanup: Date | null;
  } {
    const nextCleanup = this.lastCleanup ? 
      new Date(this.lastCleanup + CLEANUP_INTERVAL_MS) : 
      null;

    return {
      isRunning: this.isRunning,
      lastCleanup: this.lastCleanup ? new Date(this.lastCleanup) : null,
      nextCleanup,
    };
  }

  /**
   * Force run cleanup immediately
   */
  async forceCleanup(): Promise<{ deleted: number; kept: number } | null> {
    return this.runCleanup(true);
  }
}

/**
 * Convenience functions
 */

// Start the cleanup service (call this in your app's initialization)
export const startCacheCleanupService = async (): Promise<void> => {
  const service = CacheCleanupService.getInstance();
  await service.start();
};

// Stop the cleanup service (call this when app is shutting down)
export const stopCacheCleanupService = (): void => {
  const service = CacheCleanupService.getInstance();
  service.stop();
};

// Force run cleanup
export const forceRunCleanup = async (): Promise<{ deleted: number; kept: number } | null> => {
  const service = CacheCleanupService.getInstance();
  return service.forceCleanup();
};

// Get service status
export const getCacheCleanupStatus = (): {
  isRunning: boolean;
  lastCleanup: Date | null;
  nextCleanup: Date | null;
} => {
  const service = CacheCleanupService.getInstance();
  return service.getStatus();
};