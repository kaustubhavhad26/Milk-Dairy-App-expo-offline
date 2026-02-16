/**
 * Performance Monitor for debugging slow loading issues
 */

class PerformanceMonitor {
  private timers = new Map<string, number>();
  private enabled = __DEV__; // Only in development

  start(key: string): void {
    if (!this.enabled) return;
    this.timers.set(key, Date.now());
    console.log(`⏱️ Performance start: ${key}`);
  }

  end(key: string): number | null {
    if (!this.enabled) return null;
    
    const startTime = this.timers.get(key);
    if (!startTime) {
      console.warn(`❌ Performance end called without start: ${key}`);
      return null;
    }

    const duration = Date.now() - startTime;
    this.timers.delete(key);
    
    const emoji = duration > 1000 ? '🐌' : duration > 500 ? '⚠️' : '✅';
    console.log(`${emoji} Performance end: ${key} took ${duration}ms`);
    
    return duration;
  }

  measure<T>(key: string, fn: () => Promise<T>): Promise<T> {
    if (!this.enabled) return fn();
    
    this.start(key);
    return fn().finally(() => {
      this.end(key);
    });
  }

  measureSync<T>(key: string, fn: () => T): T {
    if (!this.enabled) return fn();
    
    this.start(key);
    try {
      return fn();
    } finally {
      this.end(key);
    }
  }
}

export const perfMonitor = new PerformanceMonitor();