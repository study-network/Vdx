import { supabaseAdmin } from './supabase-admin';

/**
 * Upstream API base URL — configured from Admin Panel → Settings → Backend API URL.
 * Stored in `app_config` table with key = `upstreamApiUrl`.
 * 
 * NO hardcoded default: if not configured, returns null so the calling route
 * can return a clear "Please configure in Admin Panel" error instead of
 * silently hitting a broken URL.
 */

// In-memory cache (avoids hitting Supabase on every API request)
let _cachedUrl: string | null = null;
let _cacheTimestamp = 0;
let _isCacheSet = false; // distinguish between "cached null" and "not yet fetched"
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Returns the configured upstream API base URL, or null if not configured.
 * Reads from Supabase `app_config` table with key `upstreamApiUrl`.
 * Result is cached for 5 minutes.
 */
export async function getUpstreamBaseUrl(): Promise<string | null> {
    const now = Date.now();
    if (_isCacheSet && (now - _cacheTimestamp) < CACHE_TTL_MS) {
        return _cachedUrl;
    }

    try {
        const { data, error } = await supabaseAdmin
            .from('app_config')
            .select('value')
            .eq('key', 'upstreamApiUrl')
            .abortSignal(AbortSignal.timeout(2000))
            .maybeSingle();

        if (!error && data?.value && data.value.trim() !== '') {
            // Strip trailing slash for consistency
            _cachedUrl = data.value.trim().replace(/\/+$/, '');
        } else {
            _cachedUrl = null; // Not configured
        }
    } catch {
        _cachedUrl = null;
    }

    _cacheTimestamp = now;
    _isCacheSet = true;
    return _cachedUrl;
}

/**
 * Builds a full upstream endpoint URL, or returns null if not configured.
 * Example: getUpstreamUrl('pw/video') → 'https://your-api.com/api/pw/video'
 * Returns null if admin has not configured an upstream URL in Settings.
 */
export async function getUpstreamUrl(path: string): Promise<string | null> {
    const base = await getUpstreamBaseUrl();
    if (!base) return null;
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
    _isCacheSet = false;
}

// ═══════════════════════════════════════════════════════
// PW CONFIG HELPERS (Cloudflare clearance, auth token)
// ═══════════════════════════════════════════════════════

const _configCache: Record<string, { value: string | null; timestamp: number }> = {};
const CFG_CACHE_TTL_MS = 60 * 1000; // 1 minute TTL for cookies to update relatively quickly

async function getConfigValue(key: string): Promise<string | null> {
    const now = Date.now();
    const cached = _configCache[key];
    if (cached && (now - cached.timestamp) < CFG_CACHE_TTL_MS) {
        return cached.value;
    }

    try {
        const { data, error } = await supabaseAdmin
            .from('app_config')
            .select('value')
            .eq('key', key)
            .abortSignal(AbortSignal.timeout(2000))
            .maybeSingle();

        const value = (!error && data?.value && data.value.trim() !== '') ? data.value.trim() : null;
        _configCache[key] = { value, timestamp: now };
        return value;
    } catch {
        return cached ? cached.value : null; // Fallback to stale cached value on error
    }
}

export async function getPwCfClearance(): Promise<string | null> {
    return getConfigValue('pwCfClearance');
}

export async function getPwAuthToken(): Promise<string | null> {
    return getConfigValue('pwAuthToken');
}

export async function getPwRefreshToken(): Promise<string | null> {
    return getConfigValue('pwRefreshToken');
}

export function invalidateConfigCache(key: string): void {
    delete _configCache[key];
}

/**
 * Automatively refresh the global/admin Penpencil token using the stored refresh token.
 * Updates both pwAuthToken and pwRefreshToken in Supabase app_config on success.
 */
export async function refreshGlobalPwToken(): Promise<string | null> {
    try {
        const refreshToken = await getConfigValue('pwRefreshToken');
        if (!refreshToken) {
            console.error('[Upstream] No pwRefreshToken available in database to perform refresh.');
            return null;
        }

        const clientSecret = process.env.PW_CLIENT_SECRET;
        if (!clientSecret) {
            console.error('[Upstream] PW_CLIENT_SECRET environment variable is not set. Aborting token refresh.');
            return null;
        }

        console.log('[Upstream] Attempting global PW token refresh...');
        const response = await fetch('https://api.penpencil.co/v3/oauth/token', {
            method: 'POST',
            headers: {
                'accept': '*/*',
                'content-type': 'application/json',
                'origin': 'https://www.pw.live',
                'referer': 'https://www.pw.live/',
                'client-id': '5eb393ee95fab7468a79d189',
                'client-type': 'WEB',
                'randomid': '2deaf6c5-6d59-41a7-ab12-36ba28c96fd7',
                'x-sdk-version': '0.0.12',
                'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            },
            body: JSON.stringify({
                client_id: 'system-admin',
                client_secret: clientSecret,
                grant_type: 'refresh_token',
                refresh_token: refreshToken,
                organizationId: '5eb393ee95fab7468a79d189'
            })
        });

        if (!response.ok) {
            const errBody = await response.text();
            console.error('[Upstream] PW token refresh request failed:', response.status, errBody);
            return null;
        }

        const data = await response.json();
        if (data && data.success && data.data) {
            const newAccessToken = data.data.access_token || data.data.accessToken || data.data.token;
            const newRefreshToken = data.data.refresh_token || data.data.refreshToken;

            if (newAccessToken) {
                console.log('[Upstream] Global PW token refreshed successfully!');
                
                // Save new values to database
                const updates = [
                    supabaseAdmin.from('app_config').upsert(
                        { key: 'pwAuthToken', value: newAccessToken, updatedAt: new Date().toISOString() },
                        { onConflict: 'key' }
                    )
                ];

                if (newRefreshToken) {
                    updates.push(
                        supabaseAdmin.from('app_config').upsert(
                            { key: 'pwRefreshToken', value: newRefreshToken, updatedAt: new Date().toISOString() },
                            { onConflict: 'key' }
                        )
                    );
                }

                await Promise.all(updates);

                // Invalidate local memory cache immediately
                invalidateConfigCache('pwAuthToken');
                if (newRefreshToken) invalidateConfigCache('pwRefreshToken');

                return newAccessToken;
            }
        }
        return null;
    } catch (e) {
        console.error('[Upstream] Error during global PW token refresh:', e);
        return null;
    }
}

