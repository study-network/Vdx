import { supabaseAdmin } from './supabase-admin';

/**
 * Default upstream API base URL.
 * This can be overridden from the admin panel Settings → Backend API URL.
 * The value is stored in the `app_config` table with key = `upstreamApiUrl`.
 */
const DEFAULT_UPSTREAM = 'https://apiserverpro.netlify.app/api';

// In-memory cache (avoids hitting Supabase on every API request)
let _cachedUrl: string | null = null;
let _cacheTimestamp = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Returns the configured upstream API base URL.
 * Reads from Supabase `app_config` table, falls back to DEFAULT_UPSTREAM.
 * Result is cached for 5 minutes.
 */
export async function getUpstreamBaseUrl(): Promise<string> {
    const now = Date.now();
    if (_cachedUrl && (now - _cacheTimestamp) < CACHE_TTL_MS) {
        return _cachedUrl;
    }

    try {
        const { data, error } = await supabaseAdmin
            .from('app_config')
            .select('value')
            .eq('key', 'upstreamApiUrl')
            .single();

        if (!error && data?.value) {
            // Strip trailing slash for consistency
            _cachedUrl = data.value.replace(/\/+$/, '');
        } else {
            _cachedUrl = DEFAULT_UPSTREAM;
        }
    } catch {
        _cachedUrl = DEFAULT_UPSTREAM;
    }

    _cacheTimestamp = now;
    return _cachedUrl!;
}

/**
 * Builds a full upstream endpoint URL.
 * Example: getUpstreamUrl('pw/video') → 'https://apiserverpro.netlify.app/api/pw/video'
 */
export async function getUpstreamUrl(path: string): Promise<string> {
    const base = await getUpstreamBaseUrl();
    // Ensure no double slashes
    const cleanPath = path.replace(/^\/+/, '');
    return `${base}/${cleanPath}`;
}

/**
 * Invalidates the cached upstream URL.
 * Call this when the admin updates the URL from the settings panel.
 */
export function invalidateUpstreamCache(): void {
    _cachedUrl = null;
    _cacheTimestamp = 0;
}
