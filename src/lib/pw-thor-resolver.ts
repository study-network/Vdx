/**
 * PW Thor Direct Video Resolver
 * 
 * Resolves video URLs directly from pwthor.live using per-user tokens
 * stored in the `pw_tokens` Supabase table.
 * 
 * Flow:
 *   1. Look up user's PW tokens from DB
 *   2. Fetch watch page HTML → extract secureToken + dynamicKey
 *   3. Call get-video-url API → MPD + signedUrl
 *   4. Fetch MPD manifest → extract KID
 *   5. Call get-otp API → ClearKey
 * 
 * This module is INDEPENDENT of the existing upstream/fallback chains
 * and only activates when a valid firebaseUid with PW tokens is available.
 */

import { supabaseAdmin } from './supabase-admin';

const PW_BASE = 'https://pwthor.live';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36';

interface PwTokens {
    accessToken: string;
    refreshToken: string;
    anonId: string;
    expiresAt: string;
}

interface PwResolvedVideo {
    success: boolean;
    timestamp: number;
    data: {
        hls: { url: string };
        dash: {
            url: string;
            drmDetails: {
                keys: Array<{ kid: string; key: string }>;
            };
        };
    };
}

// ── Fetch user's PW tokens from database ──
async function getUserPwTokens(firebaseUid: string): Promise<PwTokens | null> {
    try {
        const { data, error } = await supabaseAdmin
            .from('pw_tokens')
            .select('accessToken, refreshToken, anonId, expiresAt')
            .eq('userId', firebaseUid)
            .abortSignal(AbortSignal.timeout(2000))
            .maybeSingle();

        if (error || !data) return null;

        // Check expiry
        const expiresAt = new Date(data.expiresAt);
        if (expiresAt <= new Date()) {
            console.warn('[PW-Thor] Token expired for user:', firebaseUid);
            return null;
        }

        return data as PwTokens;
    } catch {
        return null;
    }
}

// ── Build cookie string from tokens ──
function buildCookieString(tokens: PwTokens, extraCookies?: Record<string, string>): string {
    const cookies: Record<string, string> = {
        anon_id: tokens.anonId,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        ...extraCookies,
    };
    return Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ');
}

// ── Standard headers for PW Thor requests ──
function pwHeaders(cookies: string, referer?: string): Record<string, string> {
    return {
        'accept': '*/*',
        'cookie': cookies,
        'user-agent': UA,
        ...(referer ? { referer } : {}),
    };
}

// ── Step 1: Fetch watch page → extract secureToken + dynamicKey + fresh cookies ──
async function extractSecureToken(
    batchId: string,
    subjectId: string,
    contentId: string,
    tokens: PwTokens
): Promise<{ secureToken: string; dynamicKey: string; mergedCookies: string } | null> {
    const watchUrl = `${PW_BASE}/watch?batchId=${batchId}&SubjectId=${subjectId}&ChildId=${contentId}&Type=penpencilvdo&VideoUrl=&isLocked=true`;
    const cookies = buildCookieString(tokens);

    console.log(`[PW-Thor] Step 1: Fetching watch page...`);

    const res = await fetch(watchUrl, {
        headers: pwHeaders(cookies, watchUrl),
        redirect: 'follow',
        signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
        console.error(`[PW-Thor] Watch page returned ${res.status}`);
        return null;
    }

    // Merge Set-Cookie headers with existing cookies
    const setCookies = res.headers.getSetCookie?.() || [];
    const cookieMap: Record<string, string> = {};

    // Parse existing
    for (const part of cookies.split('; ')) {
        const [k, ...v] = part.split('=');
        cookieMap[k] = v.join('=');
    }
    // Parse new from response
    for (const sc of setCookies) {
        const cookiePart = sc.split(';')[0];
        const [k, ...v] = cookiePart.split('=');
        cookieMap[k.trim()] = v.join('=');
    }
    const mergedCookies = Object.entries(cookieMap).map(([k, v]) => `${k}=${v}`).join('; ');

    const html = await res.text();
    console.log(`[PW-Thor] Watch page: ${html.length} bytes, ${setCookies.length} new cookies`);

    // Extract secureToken and dynamicKey from RSC HTML
    let secureToken: string | null = null;
    let dynamicKey: string | null = null;

    // Pattern 1: escaped JSON in RSC push blocks
    const escapedTokenMatch = html.match(/\\?"secureToken\\?"\s*:\s*\\?"([^"\\]+(?:\\.[^"\\]*)*)\\?"/);
    const escapedKeyMatch = html.match(/\\?"dynamicKey\\?"\s*:\s*\\?"([^"\\]+)\\?"/);

    if (escapedTokenMatch) secureToken = escapedTokenMatch[1];
    if (escapedKeyMatch) dynamicKey = escapedKeyMatch[1];

    // Pattern 2: fallback raw text search
    if (!secureToken) {
        const rawMatch = html.match(/secureToken[\\]*"[:\\s]*[\\]*"([a-f0-9]+:[a-f0-9]+)[\\]*"/i);
        if (rawMatch) secureToken = rawMatch[1];
    }
    if (!dynamicKey) {
        const rawMatch = html.match(/dynamicKey[\\]*"[:\\s]*[\\]*"(\w+)[\\]*"/i);
        if (rawMatch) dynamicKey = rawMatch[1];
    }

    if (secureToken && dynamicKey) {
        console.log(`[PW-Thor] ✅ secureToken extracted (${secureToken.substring(0, 30)}...)`);
        console.log(`[PW-Thor] ✅ dynamicKey: ${dynamicKey}`);
        return { secureToken, dynamicKey, mergedCookies };
    }

    console.error(`[PW-Thor] ❌ Could not extract secureToken/dynamicKey`);
    return null;
}

// ── Step 2: Get video URL (MPD + signedUrl) ──
async function getVideoUrl(
    dynamicKey: string,
    secureToken: string,
    cookies: string
): Promise<{ mpdUrl: string; signedUrl: string; fullUrl: string } | null> {
    const url = `${PW_BASE}/api/get-video-url?${dynamicKey}=${encodeURIComponent(secureToken)}`;
    console.log(`[PW-Thor] Step 2: Fetching video URL...`);

    const res = await fetch(url, {
        headers: pwHeaders(cookies, `${PW_BASE}/watch`),
        signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
        console.error(`[PW-Thor] get-video-url returned ${res.status}`);
        return null;
    }

    const data = await res.json();
    if (!data.success || !data.data?.url) {
        console.error(`[PW-Thor] get-video-url failed:`, JSON.stringify(data).substring(0, 200));
        return null;
    }

    const mpdUrl = data.data.url;
    const signedUrl = data.data.signedUrl || '';
    console.log(`[PW-Thor] ✅ MPD URL obtained`);
    return { mpdUrl, signedUrl, fullUrl: mpdUrl + signedUrl };
}

// ── Step 3: Extract KID from MPD manifest ──
async function extractKid(fullMpdUrl: string): Promise<string | null> {
    console.log(`[PW-Thor] Step 3: Fetching MPD for KID...`);

    const res = await fetch(fullMpdUrl, {
        headers: { 'user-agent': UA },
        signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
        console.error(`[PW-Thor] MPD fetch returned ${res.status}`);
        return null;
    }

    const mpd = await res.text();
    const kidMatch = mpd.match(/default_KID="([0-9a-f-]+)"/i) || mpd.match(/cenc:default_KID="([0-9a-f-]+)"/i);

    if (kidMatch) {
        const kid = kidMatch[1].replace(/-/g, '').toLowerCase();
        console.log(`[PW-Thor] ✅ KID: ${kid}`);
        return kid;
    }

    console.error(`[PW-Thor] ❌ No KID found in MPD`);
    return null;
}

// ── Step 4: Get ClearKey from OTP endpoint ──
async function getClearKey(kid: string, cookies: string): Promise<{ kid: string; key: string } | null> {
    const url = `${PW_BASE}/api/get-otp?kid=${kid}`;
    console.log(`[PW-Thor] Step 4: Fetching ClearKey...`);

    const res = await fetch(url, {
        headers: pwHeaders(cookies, `${PW_BASE}/watch`),
        signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
        console.error(`[PW-Thor] get-otp returned ${res.status}`);
        return null;
    }

    const data = await res.json();
    if (data.clearKeys && data.clearKeys[kid]) {
        const key = data.clearKeys[kid];
        console.log(`[PW-Thor] ✅ ClearKey obtained`);
        return { kid, key };
    }

    console.error(`[PW-Thor] ❌ No ClearKey returned`);
    return null;
}

// ══════════════════════════════════════════════════════
// PUBLIC: Main resolver — orchestrates the full 4-step flow
// ══════════════════════════════════════════════════════

/**
 * Resolves a PW Thor video using per-user tokens.
 * Returns null if the user has no PW tokens or any step fails.
 * Callers should fall through to their existing resolution paths.
 */
export async function resolvePwThor(
    batchId: string,
    childId: string,
    subjectId: string,
    firebaseUid: string
): Promise<PwResolvedVideo | null> {
    console.log(`[PW-Thor] Starting resolution for user=${firebaseUid}, batch=${batchId}, child=${childId}`);

    // Step 0: Get user's PW tokens
    const tokens = await getUserPwTokens(firebaseUid);
    if (!tokens) {
        console.log(`[PW-Thor] No valid PW tokens for user ${firebaseUid}`);
        return null;
    }

    try {
        // Step 1: Extract secureToken from watch page
        const tokenData = await extractSecureToken(batchId, subjectId, childId, tokens);
        if (!tokenData) return null;

        // Step 2: Get video URL
        const videoData = await getVideoUrl(tokenData.dynamicKey, tokenData.secureToken, tokenData.mergedCookies);
        if (!videoData) return null;

        // Build HLS URL from MPD URL
        const fullMpdUrl = videoData.fullUrl;
        const fullHlsUrl = fullMpdUrl.replace('master.mpd', 'master.m3u8');

        // Step 3: Extract KID from MPD
        const kid = await extractKid(fullMpdUrl);

        // Step 4: Get ClearKey (if DRM-protected)
        let drmKeys: Array<{ kid: string; key: string }> = [];
        if (kid) {
            const clearKey = await getClearKey(kid, tokenData.mergedCookies);
            if (clearKey) {
                drmKeys = [clearKey];
            }
        }

        console.log(`[PW-Thor] ✅ Full resolution complete! DRM keys: ${drmKeys.length}`);

        return {
            success: true,
            timestamp: Math.floor(Date.now() / 1000),
            data: {
                hls: { url: fullHlsUrl },
                dash: {
                    url: fullMpdUrl,
                    drmDetails: {
                        keys: drmKeys,
                    },
                },
            },
        };
    } catch (error: any) {
        console.error(`[PW-Thor] Resolution failed:`, error.message);
        return null;
    }
}
