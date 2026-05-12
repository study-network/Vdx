// In-memory rate limiter for Vercel serverless
// Uses a Map with identifier → request timestamps. Auto-cleans old entries.
//
// IMPORTANT: On Vercel serverless, each function instance has its own memory,
// so rate limiting is per-instance, not global. This means the effective
// limits are higher than configured (which is fine for abuse prevention).

interface RateLimitEntry {
  timestamps: number[];
}

const store = new Map<string, RateLimitEntry>();

// Clean stale entries every 5 minutes
const CLEANUP_INTERVAL = 5 * 60 * 1000;
let lastCleanup = Date.now();

function cleanup(windowMs: number) {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL) return;
  lastCleanup = now;
  const cutoff = now - windowMs;
  for (const [key, entry] of store.entries()) {
    entry.timestamps = entry.timestamps.filter(t => t > cutoff);
    if (entry.timestamps.length === 0) store.delete(key);
  }
}

export interface RateLimitConfig {
  windowMs: number;   // Time window in ms (e.g. 60000 = 1 min)
  maxRequests: number; // Max requests per window
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number; // Unix timestamp when window resets
}

/**
 * Build a rate-limit identifier from the request.
 * 
 * Uses API key + IP combo when available, so that different app users
 * behind the same carrier NAT (shared IP) are not penalized together.
 * Falls back to IP-only for unauthenticated requests (which should be rare).
 */
export function getRateLimitIdentifier(request: Request): string {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')
    || 'unknown';

  // Support anonId header for anonymous users (e.g. before login)
  const anonId = request.headers.get('x-anon-id');
  if (anonId) {
    return `device:${anonId}:${ip}`;
  }

  // If request has a valid API key, use a broader identifier
  // (the API key is shared across all app users, so we use IP as differentiator)
  const apiKey = request.headers.get('x-api-key');
  if (apiKey) {
    // For authenticated app requests, use the IP but with a higher effective limit
    // The key presence is just used to differentiate app traffic from anonymous scrapers
    return `app:${ip}`;
  }

  // For unauthenticated requests (potential abuse), use stricter IP-based limiting
  return `anon:${ip}`;
}

export function checkRateLimit(identifier: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  cleanup(config.windowMs);

  let entry = store.get(identifier);
  if (!entry) {
    entry = { timestamps: [] };
    store.set(identifier, entry);
  }

  // Remove timestamps outside the window
  const windowStart = now - config.windowMs;
  entry.timestamps = entry.timestamps.filter(t => t > windowStart);

  const remaining = Math.max(0, config.maxRequests - entry.timestamps.length);
  const resetAt = entry.timestamps.length > 0
    ? entry.timestamps[0] + config.windowMs
    : now + config.windowMs;

  if (entry.timestamps.length >= config.maxRequests) {
    return { allowed: false, remaining: 0, resetAt };
  }

  entry.timestamps.push(now);
  return { allowed: true, remaining: remaining - 1, resetAt };
}

// ── Pre-configured limiters ──
// NOTE: On Vercel serverless, each cold-started instance has its own store,
// so effective limits are already multiplied across instances.
// These values are per-IP-per-instance.

// General API: generous limit for normal app usage (data fetches, lists, etc.)
export const API_RATE_LIMIT: RateLimitConfig = { windowMs: 60_000, maxRequests: 500 };

// Auth-adjacent actions (enrollment, FCM registration, analytics writes)
// These are user-initiated one-off actions, not rapid-fire — be generous
export const AUTH_RATE_LIMIT: RateLimitConfig = { windowMs: 60_000, maxRequests: 300 };

// Heavy/expensive operations (video URL resolution, OTP, file downloads)
// Still need protection against abuse, but shouldn't block real users
export const HEAVY_RATE_LIMIT: RateLimitConfig = { windowMs: 60_000, maxRequests: 200 };
