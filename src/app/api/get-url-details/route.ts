import { NextResponse } from 'next/server';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';
import { autoDecrypt } from '@/lib/decrypt';

/**
 * Combined Video URL Details API
 * 
 * Combines 3 upstream calls into 1:
 *   Step 1: get-url → MPD URL + signedUrl
 *   Step 2: kid → Extract KID from MPD
 *   Step 3: otp → Get decryption key
 * 
 * Returns HLS + DASH URLs with signed tokens, ready for direct playback.
 * 
 * Query params: batchId, childId (lectureId)
 * Response format matches pimaxer: { success, data: { hls: { url }, dash: { url, drmDetails } } }
 */

import { getUpstreamUrl } from '@/lib/upstream';

async function fetchJson(url: string, timeoutMs = 15000): Promise<any> {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Upstream ${res.status}: ${body.substring(0, 200)}`);
    }
    return res.json();
}

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const batchId = sanitizeParam(searchParams.get('batchId'));
        const childId = sanitizeParam(searchParams.get('childId'));

        if (!batchId || !childId) {
            return NextResponse.json(
                { success: false, error: 'batchId and childId are required' },
                { status: 400 }
            );
        }

        console.log(`[get-url-details] Starting: batch=${batchId}, child=${childId}`);

        // ── Step 1: Get Video URL (MPD + signedUrl) ──
        const UPSTREAM_VIDEO = await getUpstreamUrl('pw/video');
        const videoUrl = `${UPSTREAM_VIDEO}?batchId=${encodeURIComponent(batchId)}&childId=${encodeURIComponent(childId)}&subjectId=default`;
        console.log(`[get-url-details] Step 1: Fetching video URL...`);
        
        let videoData = await fetchJson(videoUrl);
        videoData = await autoDecrypt(videoData);
        console.log(`[get-url-details] Step 1 result:`, JSON.stringify(videoData).substring(0, 200));

        // Extract MPD URL and combine with signedUrl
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
            return NextResponse.json({
                success: false,
                error: 'Could not extract video URL from upstream',
                debug: { videoData: JSON.stringify(videoData).substring(0, 300) }
            }, { status: 502 });
        }

        const fullMpdUrl = mpdBaseUrl + signedParams;
        console.log(`[get-url-details] Full MPD URL: ${fullMpdUrl.substring(0, 80)}...`);

        // Build HLS URL by replacing master.mpd with master.m3u8
        const fullHlsUrl = fullMpdUrl.replace('master.mpd', 'master.m3u8');

        // ── Step 2: Get KID from MPD ──
        let kid = '';
        let key = '';
        try {
            console.log(`[get-url-details] Step 2: Fetching KID...`);
            const UPSTREAM_KID = await getUpstreamUrl('pw/kid');
            const kidUrl = `${UPSTREAM_KID}?mpdUrl=${encodeURIComponent(fullMpdUrl)}`;
            let kidData = await fetchJson(kidUrl);
            kidData = await autoDecrypt(kidData);
            kid = (kidData?.kid || '').toString();
            console.log(`[get-url-details] KID: ${kid}`);

            // ── Step 3: Get Decryption Key ──
            if (kid) {
                console.log(`[get-url-details] Step 3: Fetching OTP/Key...`);
                const UPSTREAM_OTP = await getUpstreamUrl('pw/otp');
                const otpUrl = `${UPSTREAM_OTP}?kid=${encodeURIComponent(kid)}`;
                let otpData = await fetchJson(otpUrl);
                otpData = await autoDecrypt(otpData);
                key = (otpData?.key || '').toString();
                console.log(`[get-url-details] Key obtained: ${key ? 'yes' : 'no'}`);
            }
        } catch (drmError) {
            // DRM steps are optional — video may still play without them
            console.warn(`[get-url-details] DRM step failed (non-fatal):`, drmError);
        }

        // ── Build pimaxer-compatible response ──
        const response = {
            success: true,
            timestamp: Math.floor(Date.now() / 1000),
            data: {
                hls: {
                    url: fullHlsUrl,
                },
                dash: {
                    url: fullMpdUrl,
                    drmDetails: {
                        keys: kid && key ? [{ kid, key }] : [],
                    },
                },
            },
        };

        console.log(`[get-url-details] Returning HLS + DASH URLs`);
        return NextResponse.json(response);
    }, HEAVY_RATE_LIMIT);
}
