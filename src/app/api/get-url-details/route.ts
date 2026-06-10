export const maxDuration = 30;

import { NextResponse } from 'next/server';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';
import { autoDecrypt } from '@/lib/decrypt';
import { supabaseAdmin } from '@/lib/supabase-admin';
import {
    makeVideoKey,
    getCachedVideo,
    setCachedVideo,
    getFailedVideo,
    setFailedVideo,
} from '@/lib/video-url-cache';

/**
 * Video URL Details API
 * 
 * Primary: 3-step upstream chain (get-url → kid → otp) via api.penpencil
 * Fallback: Pimaxer API (configured from admin panel / api_gallery)
 * 
 * Returns HLS + DASH URLs with signed tokens + DRM keys, ready for direct playback.
 */

import { getUpstreamUrl } from '@/lib/upstream';

async function fetchJson(url: string, timeoutMs = 12000): Promise<any> {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Upstream ${res.status}: ${body.substring(0, 200)}`);
    }
    return res.json();
}

// Get fallback video API URL from admin config (api_gallery or app_config)
async function getFallbackVideoApi(): Promise<string | null> {
    try {
        // Check api_gallery for a saved video API tagged 'video'
        const { data } = await supabaseAdmin
            .from('api_gallery')
            .select('url')
            .contains('tags', ['video-fallback'])
            .limit(1)
            .abortSignal(AbortSignal.timeout(2000))
            .maybeSingle();
        if (data?.url) return data.url;
    } catch { /* no fallback configured */ }

    // Hardcoded last-resort fallback (will be removed once admin configures gallery)
    return 'https://api.pimaxer.in/v2/videos/video-url-details';
}

// Try primary 3-step upstream chain (api.penpencil)
async function resolvePrimary(batchId: string, childId: string) {
    // Step 1: Get Video URL (MPD + signedUrl)
    const UPSTREAM_VIDEO = await getUpstreamUrl('pw/video');

    if (!UPSTREAM_VIDEO) {
        throw new Error('Upstream API URL not configured in Admin Panel → Settings');
    }

    const videoUrl = `${UPSTREAM_VIDEO}?batchId=${encodeURIComponent(batchId)}&childId=${encodeURIComponent(childId)}&subjectId=default`;
    console.log(`[get-url-details] Step 1: Fetching video URL...`);

    let videoData = await fetchJson(videoUrl);
    videoData = await autoDecrypt(videoData);

    let mpdBaseUrl = '';
    let signedParams = '';

    if (videoData?.data) {
        const d = Array.isArray(videoData.data) ? videoData.data[0] : videoData.data;
        mpdBaseUrl = (d?.url || '').toString();
        signedParams = (d?.signedUrl || '').toString();
    } else if (videoData?.url) {
        mpdBaseUrl = videoData.url.toString();
        signedParams = (videoData.signedUrl || '').toString();
    }

    if (!mpdBaseUrl) {
        throw new Error('Could not extract video URL from upstream');
    }

    const fullMpdUrl = mpdBaseUrl + signedParams;
    const fullHlsUrl = fullMpdUrl.replace('master.mpd', 'master.m3u8');

    // Step 2: Get KID from MPD
    let kid = '';
    let key = '';
    try {
        const UPSTREAM_KID = await getUpstreamUrl('pw/kid');
        const kidUrl = `${UPSTREAM_KID}?mpdUrl=${encodeURIComponent(fullMpdUrl)}`;
        let kidData = await fetchJson(kidUrl);
        kidData = await autoDecrypt(kidData);
        kid = (kidData?.kid || '').toString();

        // Step 3: Get Decryption Key
        if (kid) {
            const UPSTREAM_OTP = await getUpstreamUrl('pw/otp');
            const otpUrl = `${UPSTREAM_OTP}?kid=${encodeURIComponent(kid)}`;
            let otpData = await fetchJson(otpUrl);
            otpData = await autoDecrypt(otpData);
            key = (otpData?.key || '').toString();
        }
    } catch (drmError) {
        console.warn(`[get-url-details] DRM step failed (non-fatal):`, drmError);
    }

    return {
        success: true,
        timestamp: Math.floor(Date.now() / 1000),
        data: {
            hls: { url: fullHlsUrl },
            dash: {
                url: fullMpdUrl,
                drmDetails: {
                    keys: kid && key ? [{ kid, key }] : [],
                },
            },
        },
    };
}

// Try fallback API (pimaxer or admin-configured)
async function resolveFallback(batchId: string, childId: string) {
    const fallbackUrl = await getFallbackVideoApi();
    if (!fallbackUrl) throw new Error('No fallback video API configured');

    console.log(`[get-url-details] Trying fallback: ${fallbackUrl}`);
    const url = `${fallbackUrl}?parentId=${encodeURIComponent(batchId)}&childId=${encodeURIComponent(childId)}`;
    const data = await fetchJson(url, 15000);

    if (!data?.success || !data?.data) {
        throw new Error('Fallback API returned invalid data');
    }

    return data;
}

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const batchId = sanitizeParam(searchParams.get('batchId'));
        const childId = sanitizeParam(searchParams.get('childId'));
        const subjectId = sanitizeParam(searchParams.get('subjectId')) || 'default';

        if (!batchId || !childId) {
            return NextResponse.json(
                { success: false, error: 'batchId and childId are required' },
                { status: 400 }
            );
        }

        const cacheKey = makeVideoKey(batchId, childId, subjectId);

        // ── Check in-memory cache first ──
        const cached = getCachedVideo(cacheKey);
        if (cached) {
            console.log(`[get-url-details] Cache hit for ${batchId}:${childId}`);
            return NextResponse.json(cached);
        }

        // ── Check negative cache (prevents retry storms) ──
        const failedMsg = getFailedVideo(cacheKey);
        if (failedMsg) {
            console.log(`[get-url-details] Negative cache hit: ${failedMsg}`);
            return NextResponse.json(
                { success: false, error: failedMsg, cached_failure: true },
                { status: 502 }
            );
        }

        console.log(`[get-url-details] Starting: batch=${batchId}, child=${childId}`);

        // ── Try primary: api.penpencil upstream chain ──
        try {
            const result = await resolvePrimary(batchId, childId);
            console.log(`[get-url-details] Primary succeeded`);
            setCachedVideo(cacheKey, result);
            return NextResponse.json(result);
        } catch (primaryError: any) {
            console.warn(`[get-url-details] Primary failed: ${primaryError.message}`);
        }

        // ── Fallback: Pimaxer or admin-configured API ──
        try {
            const result = await resolveFallback(batchId, childId);
            console.log(`[get-url-details] Fallback succeeded`);
            setCachedVideo(cacheKey, result);
            return NextResponse.json(result);
        } catch (fallbackError: any) {
            const errorMsg = 'Failed to resolve video from all sources';
            console.error(`[get-url-details] All sources failed: ${fallbackError.message}`);
            setFailedVideo(cacheKey, errorMsg);
            return NextResponse.json(
                { success: false, error: errorMsg },
                { status: 502 }
            );
        }
    }, { rateConfig: HEAVY_RATE_LIMIT });
}
