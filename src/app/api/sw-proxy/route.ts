export const maxDuration = 10;
import { NextResponse } from 'next/server';
import { secureCompare } from '@/lib/api-auth';

const SW_ALLOWED_HOSTS = [
    'selectionwaylive.hranker.com',
    'hranker.com',
    'live.hranker.com',
    'cdn.selectionway.com',
    'selectionway.com',
    'vod.hranker.com',
    'stream.hranker.com',
];

const SW_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36',
    'Referer': 'https://selectionway.com/',
    'Origin': 'https://selectionway.com',
    'Accept': '*/*',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache',
};

/**
 * SW HLS Full-Chain Proxy — GET /api/sw-proxy?url=<encoded_url>&key=<apiKey>
 *
 * Fetches m3u8 playlists AND AES-128 key files server-side with proper SW
 * Referer headers, bypassing hranker.com CDN hotlink protection.
 *
 * For m3u8 files: rewrites ALL internal URLs (sub-playlists, EXT-X-KEY,
 * EXT-X-MAP, segment URLs) to route through this proxy so every request
 * carries the correct Referer.
 *
 * For TS segments: piped through directly.
 *
 * Security: only allows whitelisted SW CDN domains.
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

    // Security: only allow whitelisted SW CDN domains
    let parsedUrl: URL;
    try {
        parsedUrl = new URL(targetUrl);
    } catch {
        return new Response('Invalid URL', { status: 400 });
    }

    const isAllowed = SW_ALLOWED_HOSTS.some(host =>
        parsedUrl.hostname === host || parsedUrl.hostname.endsWith('.' + host)
    );
    if (!isAllowed) {
        console.warn(`[sw-proxy] Blocked host: ${parsedUrl.hostname}`);
        return new Response(`Host ${parsedUrl.hostname} not allowed`, { status: 403 });
    }

    try {
        const upstream = await fetch(targetUrl, {
            headers: SW_HEADERS,
            signal: AbortSignal.timeout(25000),
        });

        if (!upstream.ok) {
            console.error(`[sw-proxy] Upstream ${upstream.status} for ${targetUrl}`);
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

        // For key files (.key) or other binary content — pipe through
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
        console.error('[sw-proxy] Fetch error:', err instanceof Error ? err.message : "Unknown error", 'url:', targetUrl);
        return new Response(err instanceof Error ? err.message : "Unknown error", { status: 502 });
    }
}

/**
 * Rewrites ALL URL references in an m3u8 file through this proxy.
 * This ensures every request (sub-playlists, AES keys, segments) carries
 * proper SW Referer headers when fetched by ExoPlayer.
 *
 * Handles:
 *   - Segment lines (non-# lines)
 *   - #EXT-X-KEY:URI="..." — AES-128 decryption key URLs
 *   - #EXT-X-MAP:URI="..." — initialization segments
 *   - #EXT-X-MEDIA:URI="..." — alternative renditions
 */
function rewriteM3U8(m3u8Text: string, baseUrl: string, proxyOrigin: string, apiKey: string): string {
    const base = new URL(baseUrl);

    const makeProxyUrl = (rawUrl: string): string => {
        try {
            const absolute = new URL(rawUrl, base).toString();
            return `${proxyOrigin}/api/sw-proxy?url=${encodeURIComponent(absolute)}&key=${encodeURIComponent(apiKey)}`;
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
