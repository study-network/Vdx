import { NextResponse } from 'next/server';

/**
 * Next.js Catch-All Proxy Router for Physics Wallah / Penpencil
 * Handles all requests dynamically, forwards cookies/authentication headers,
 * and appends CORS headers to prevent browser-side CORS violations.
 */
async function handleProxy(request: Request, pathStr: string) {
    const { searchParams } = new URL(request.url);

    // Determine target host based on path
    const isPenpencil =
        pathStr.startsWith('v1/') ||
        pathStr.startsWith('v3/') ||
        pathStr.startsWith('oauth/') ||
        pathStr.includes('penpencil');

    const base = isPenpencil ? 'https://api.penpencil.co' : 'https://pwthor.live';

    // Construct target URL
    const targetUrl = new URL(pathStr, base);
    
    // Copy all query parameters
    searchParams.forEach((val, key) => {
        targetUrl.searchParams.set(key, val);
    });

    // Copy client headers
    const headersToSend = new Headers();
    request.headers.forEach((value, key) => {
        const lowerKey = key.toLowerCase();
        // Skip headers that could interfere with upstream routing or host validation
        if (
            lowerKey === 'host' ||
            lowerKey === 'origin' ||
            lowerKey === 'referer' ||
            lowerKey === 'content-length' ||
            lowerKey === 'connection' ||
            lowerKey === 'x-api-key'
        ) {
            return;
        }
        headersToSend.set(key, value);
    });

    // Set correct upstream headers
    if (isPenpencil) {
        headersToSend.set('Host', 'api.penpencil.co');
        headersToSend.set('Origin', 'https://www.pw.live');
        headersToSend.set('Referer', 'https://www.pw.live/');
    } else {
        headersToSend.set('Host', 'pwthor.live');
        headersToSend.set('Origin', 'https://pwthor.live');
        headersToSend.set('Referer', 'https://pwthor.live/');
    }

    let requestBody: any = null;
    if (request.method !== 'GET' && request.method !== 'HEAD') {
        try {
            requestBody = await request.arrayBuffer();
        } catch (_) {
            // No body or error reading body
        }
    }

    try {
        const response = await fetch(targetUrl.toString(), {
            method: request.method,
            headers: headersToSend,
            body: requestBody,
            signal: AbortSignal.timeout(30000),
        });

        const responseHeaders = new Headers();
        
        // Copy upstream response headers
        response.headers.forEach((value, key) => {
            const lowerKey = key.toLowerCase();
            // Filter out CORS-related headers from upstream to avoid duplicates
            if (lowerKey.startsWith('access-control-')) {
                return;
            }
            responseHeaders.set(key, value);
        });

        // Set permissive CORS headers for client access
        responseHeaders.set('Access-Control-Allow-Origin', '*');
        responseHeaders.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');
        responseHeaders.set('Access-Control-Allow-Headers', '*');

        const data = await response.arrayBuffer();
        
        return new Response(data, {
            status: response.status,
            statusText: response.statusText,
            headers: responseHeaders,
        });

    } catch (err: any) {
        console.error(`[pw-proxy] Fetch error for ${targetUrl.toString()}:`, err.message);
        
        return new Response(JSON.stringify({
            success: false,
            error: `Proxy failed to connect to upstream: ${err.message}`
        }), {
            status: 502,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            }
        });
    }
}

export async function GET(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
    const { path } = await params;
    return handleProxy(request, path ? path.join('/') : '');
}

export async function POST(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
    const { path } = await params;
    return handleProxy(request, path ? path.join('/') : '');
}

export async function OPTIONS() {
    return new Response(null, {
        status: 200,
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, PUT, PATCH, DELETE',
            'Access-Control-Allow-Headers': '*',
        }
    });
}
