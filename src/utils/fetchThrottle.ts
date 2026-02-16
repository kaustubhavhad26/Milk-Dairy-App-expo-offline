/**
 * Throttle fetch calls to prevent infinite loops and excessive API calls
 */

class FetchThrottle {
  private throttleMap = new Map<string, number>();
  private readonly THROTTLE_DELAY = 200; // Reduced to 200ms for better performance

  canFetch(endpoint: string): boolean {
    const now = Date.now();
    const lastCall = this.throttleMap.get(endpoint) || 0;
    
    if (now - lastCall < this.THROTTLE_DELAY) {
      console.warn(`🚦 Throttle: Blocking duplicate fetch to ${endpoint} (${now - lastCall}ms ago)`);
      return false;
    }
    
    this.throttleMap.set(endpoint, now);
    return true;
  }

  reset(endpoint?: string) {
    if (endpoint) {
      this.throttleMap.delete(endpoint);
    } else {
      this.throttleMap.clear();
    }
  }
}

export const fetchThrottle = new FetchThrottle();