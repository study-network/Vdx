export const maxDuration = 15;
import { NextResponse } from 'next/server';
import { secureCompare } from '@/lib/api-auth';

// Allowed CDN hostnames for Next Toppers video + PDF content
const NT_ALLOWED_HOSTS = [
    'dbil3go8szhu6.cloudfront.net',   // HLS video CDN
    'dylnd2lqy6eys.cloudfront.net',   // PDF / thumbnail CDN
    'cloudfront.net',
    'd1t9t8dldo3oi1.cloudfront.net',
    'd2xyixnyb3fhbg.cloudfront.net',
    'd1j5c5i6m6dvze.cloudfront.net',
    'nexttoppers.com',
    'course.nexttoppers.com',
    'cdn.nexttoppers.com',
];

// Headers that mimic the Next Toppers mobile app to bypass CDN hotlink protection
const NT_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36',
    'Referer': 'https://nexttoppers.com/',
    'Origin': 'https://nexttoppers.com',
    'Accept': '*/*',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache',
};

/**
 * NT HLS Full-Chain Proxy — GET /api/nt-proxy?url=<encoded_url>&key=<apiKey>
 *
 * Fetches m3u8 playlists AND TS segments server-side with proper NT
 * Referer headers, bypassing CloudFront CDN hotlink protection.
 *
 * For m3u8 files: rewrites ALL internal URLs (sub-playlists, EXT-X-KEY,
 * EXT-X-MAP, segment URLs) to route through this proxy so every request
 * carries the correct Referer.
 *
 * For TS segments and key files: piped through directly.
 *
 * Security: only allows whitelisted NT CDN domains.
 */
export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const apiKey = request.headers.get('x-api-key') || searchParams.get('key') || '';

    // Auth check
    const expectedKey = process.env.API_SECRET_KEY || '';
    if (!expectedKey || !secureCompare(apiKey, expectedKey)) {
        return new Response('Unauthorized', { status: 401 });
    }

    const targetUrl = searchParams.get('url');
    if (!targetUrl) {
        return new Response('Missing url parameter', { status: 400 });
    }

    // Security: only allow whitelisted NT CDN domains
    let parsedUrl: URL;
    try {
        parsedUrl = new URL(targetUrl);
    } catch {
        return new Response('Invalid URL', { status: 400 });
    }

    const isAllowed = NT_ALLOWED_HOSTS.some(host =>
        parsedUrl.hostname === host || parsedUrl.hostname.endsWith('.' + host)
    );
    if (!isAllowed) {
        console.warn(`[nt-proxy] Blocked host: ${parsedUrl.hostname}`);
        return new Response(`Host ${parsedUrl.hostname} not allowed`, { status: 403 });
    }

    try {
        const upstream = await fetch(targetUrl, {
            headers: NT_HEADERS,
            signal: AbortSignal.timeout(25000),
        });

        if (!upstream.ok) {
            console.error(`[nt-proxy] Upstream ${upstream.status} for ${targetUrl}`);
            return new Response(`Upstream error ${upstream.status}`, { status: upstream.status });
        }

        const contentType = upstream.headers.get('content-type') || '';
        const isM3U8 = contentType.includes('mpegurl') ||
            contentType.includes('x-mpegurl') ||
            targetUrl.includes('.m3u8') ||
            targetUrl.includes('playlist');

        if (isM3U8) {
            const text = await upstream.text();
            const rewritten = rewriteM3U8(text, targetUrl, origin, apiKey);
            return new Response(rewritten, {
                status: 200,
                headers: {
                    'Content-Type': 'application/vnd.apple.mpegurl',
                    'Access-Control-Allow-Origin': '*',
                    'Cache-Control': 'no-cache, no-store, must-revalidate',
                    'Pragma': 'no-cache',
                },
            });
        }

        // For key files (.key) or TS segments — pipe through directly
        const buffer = await upstream.arrayBuffer();
        return new Response(buffer, {
            status: 200,
            headers: {
                'Content-Type': contentType || 'application/octet-stream',
                'Access-Control-Allow-Origin': '*',
                'Cache-Control': 'public, max-age=3600',
            },
        });

    } catch (err: unknown) {
        console.error('[nt-proxy] Fetch error:', err instanceof Error ? err.message : "Unknown error", 'url:', targetUrl);
        return new Response(err instanceof Error ? err.message : "Unknown error", { status: 502 });
    }
}

/**
 * Rewrites ALL URL references in an m3u8 file through this proxy.
 * This ensures every request (sub-playlists, AES keys, TS segments) carries
 * proper NT Referer headers when fetched by ExoPlayer/BetterPlayer.
 */
function rewriteM3U8(m3u8Text: string, baseUrl: string, proxyOrigin: string, apiKey: string): string {
    const base = new URL(baseUrl);

    const makeProxyUrl = (rawUrl: string): string => {
        try {
            const absolute = new URL(rawUrl, base).toString();
            return `${proxyOrigin}/api/nt-proxy?url=${encodeURIComponent(absolute)}&key=${encodeURIComponent(apiKey)}`;
        } catch {
            return rawUrl;
        }
    };

    const lines = m3u8Text.split('\n');

    return lines.map(line => {
        const trimmed = line.trim();
        if (!trimmed) return line;

        // ── EXT-X-KEY: rewrite URI attribute ──
        if (trimmed.startsWith('#EXT-X-KEY:')) {
            return trimmed.replace(/URI="([^"]+)"/g, (_, uri) => `URI="${makeProxyUrl(uri)}"`);
        }

        // ── EXT-X-MAP: rewrite URI attribute ──
        if (trimmed.startsWith('#EXT-X-MAP:')) {
            return trimmed.replace(/URI="([^"]+)"/g, (_, uri) => `URI="${makeProxyUrl(uri)}"`);
        }

        // ── EXT-X-MEDIA: rewrite URI attribute ──
        if (trimmed.startsWith('#EXT-X-MEDIA:')) {
            return trimmed.replace(/URI="([^"]+)"/g, (_, uri) => `URI="${makeProxyUrl(uri)}"`);
        }

        // ── Skip other # tags ──
        if (trimmed.startsWith('#')) return line;

        // ── Non-comment lines = segment URLs or sub-playlist URLs ──
        return makeProxyUrl(trimmed);
    }).join('\n');
}
