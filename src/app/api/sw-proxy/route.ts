import { NextResponse } from 'next/server';

const SW_ALLOWED_HOSTS = [
    'selectionwaylive.hranker.com',
    'hranker.com',
    'live.hranker.com',
    'cdn.selectionway.com',
    'selectionway.com',
];

const SW_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    'Referer': 'https://selectionway.com/',
    'Origin': 'https://selectionway.com',
    'Accept': '*/*',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache',
};

/**
 * SW HLS Proxy — GET /api/sw-proxy?url=<encoded_m3u8_url>&key=<apiKey>
 *
 * Fetches m3u8 playlists server-side with proper SW Referer headers.
 * Rewrites relative segment/playlist URLs to absolute URLs so ExoPlayer
 * can fetch TS segments directly (CDNs rarely Referer-check .ts files).
 *
 * Security: only proxies URLs from whitelisted SW CDN hosts.
 */
export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const apiKey = request.headers.get('x-api-key') || searchParams.get('key') || '';

    // Auth check
    const expectedKey = process.env.API_SECRET_KEY || '';
    if (expectedKey && apiKey !== expectedKey) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const targetUrl = searchParams.get('url');
    if (!targetUrl) {
        return NextResponse.json({ error: 'Missing url parameter' }, { status: 400 });
    }

    // Security: only allow whitelisted SW CDN domains
    let parsedUrl: URL;
    try {
        parsedUrl = new URL(targetUrl);
    } catch {
        return NextResponse.json({ error: 'Invalid URL' }, { status: 400 });
    }

    const isAllowed = SW_ALLOWED_HOSTS.some(host =>
        parsedUrl.hostname === host || parsedUrl.hostname.endsWith('.' + host)
    );
    if (!isAllowed) {
        return NextResponse.json({ error: `Host ${parsedUrl.hostname} not allowed` }, { status: 403 });
    }

    try {
        const upstream = await fetch(targetUrl, {
            headers: SW_HEADERS,
            signal: AbortSignal.timeout(20000),
        });

        if (!upstream.ok) {
            console.error(`[sw-proxy] Upstream returned ${upstream.status} for ${targetUrl}`);
            return NextResponse.json(
                { error: `Upstream returned ${upstream.status}` },
                { status: upstream.status }
            );
        }

        const contentType = upstream.headers.get('content-type') || '';
        const isM3U8 = contentType.includes('mpegurl') ||
            targetUrl.includes('.m3u8') ||
            targetUrl.includes('playlist');

        if (isM3U8) {
            // Parse and rewrite the m3u8 playlist
            const text = await upstream.text();
            const rewritten = rewriteM3U8(text, targetUrl);

            return new Response(rewritten, {
                status: 200,
                headers: {
                    'Content-Type': 'application/x-mpegURL',
                    'Access-Control-Allow-Origin': '*',
                    'Cache-Control': 'no-cache, no-store',
                },
            });
        }

        // For non-m3u8 (key files, etc.) — pipe through as-is
        const buffer = await upstream.arrayBuffer();
        return new Response(buffer, {
            status: 200,
            headers: {
                'Content-Type': contentType || 'application/octet-stream',
                'Access-Control-Allow-Origin': '*',
                'Cache-Control': 'public, max-age=3600',
            },
        });

    } catch (err: any) {
        console.error('[sw-proxy] Fetch error:', err.message);
        return NextResponse.json({ error: err.message }, { status: 502 });
    }
}

/**
 * Rewrites an m3u8 playlist's relative URLs to absolute URLs.
 * Does NOT proxy TS segments — CDNs rarely check Referer on .ts files.
 * Only the m3u8 itself (and sub-playlists) need the Referer bypass.
 */
function rewriteM3U8(m3u8Text: string, baseUrl: string): string {
    const base = new URL(baseUrl);
    const lines = m3u8Text.split('\n');

    return lines.map(line => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) return line;

        // Convert relative URLs to absolute
        try {
            const absoluteUrl = new URL(trimmed, base).toString();
            return absoluteUrl;
        } catch {
            return line;
        }
    }).join('\n');
}
