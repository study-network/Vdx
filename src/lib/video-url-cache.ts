/**
 * In-memory LRU cache for resolved video URLs.
 *
 * Prevents duplicate resolution chains (PW Thor 4-step, primary 3-step)
 * by caching final HLS/DASH URLs for a short TTL.
 *
 * Also includes a "negative cache" to prevent retry storms when all
 * resolution methods fail for a given video.
 *
 * NOTE: On Vercel serverless each function instance has its own cache,
 * so this is per-instance. That's fine — even partial cache hits
 * dramatically reduce CPU and upstream load.
 */

interface CacheEntry<T> {
    value: T;
    expiresAt: number;
}

const VIDEO_CACHE_TTL_MS = 5 * 60 * 1000;   // 5 minutes for successful resolutions
const FAILURE_CACHE_TTL_MS = 60 * 1000;      // 1 minute for failed resolutions
const MAX_ENTRIES = 500;

const cache = new Map<string, CacheEntry<any>>();
const failureCache = new Map<string, CacheEntry<string>>();

/**
 * Evict expired and excess entries (oldest first).
 */
function evict<T>(store: Map<string, CacheEntry<T>>, maxSize: number): void {
    const now = Date.now();

    // Remove expired entries
    for (const [key, entry] of store) {
        if (entry.expiresAt <= now) {
            store.delete(key);
        }
    }

    // If still over capacity, remove oldest entries
    if (store.size > maxSize) {
        const excess = store.size - maxSize;
        let removed = 0;
        for (const key of store.keys()) {
            if (removed >= excess) break;
            store.delete(key);
            removed++;
        }
    }
}

/**
 * Build a cache key for a video resolution request.
 */
export function makeVideoKey(batchId: string, childId: string, subjectId?: string): string {
    return `video:${batchId}:${childId}:${subjectId || 'default'}`;
}

/**
 * Get a cached video resolution result.
 * Returns null if not cached or expired.
 */
export function getCachedVideo<T = any>(key: string): T | null {
    const entry = cache.get(key);
    if (!entry) return null;

    if (entry.expiresAt <= Date.now()) {
        cache.delete(key);
        return null;
    }

    return entry.value as T;
}

/**
 * Cache a successful video resolution result.
 */
export function setCachedVideo<T = any>(key: string, value: T, ttlMs: number = VIDEO_CACHE_TTL_MS): void {
    evict(cache, MAX_ENTRIES);
    cache.set(key, {
        value,
        expiresAt: Date.now() + ttlMs,
    });
}

/**
 * Check if a video resolution recently failed (prevents retry storms).
 * Returns the error message if in negative cache, null otherwise.
 */
export function getFailedVideo(key: string): string | null {
    const entry = failureCache.get(key);
    if (!entry) return null;

    if (entry.expiresAt <= Date.now()) {
        failureCache.delete(key);
        return null;
    }

    return entry.value;
}

/**
 * Mark a video resolution as recently failed.
 */
export function setFailedVideo(key: string, errorMsg: string): void {
    evict(failureCache, MAX_ENTRIES);
    failureCache.set(key, {
        value: errorMsg,
        expiresAt: Date.now() + FAILURE_CACHE_TTL_MS,
    });
}

// ── In-memory cache for app apiConfig lookups ──
// Prevents hitting Supabase on every /api/proxy call.

const APP_CONFIG_TTL_MS = 5 * 60 * 1000; // 5 minutes
const appConfigCache = new Map<string, CacheEntry<any>>();

export function getCachedAppConfig(appId: string): any | null {
    const entry = appConfigCache.get(appId);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
        appConfigCache.delete(appId);
        return null;
    }
    return entry.value;
}

export function setCachedAppConfig(appId: string, config: any): void {
    evict(appConfigCache, 100);
    appConfigCache.set(appId, {
        value: config,
        expiresAt: Date.now() + APP_CONFIG_TTL_MS,
    });
}
