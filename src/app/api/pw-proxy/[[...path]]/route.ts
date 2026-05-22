import { getPwCfClearance, getPwAuthToken, refreshGlobalPwToken } from '@/lib/upstream';

/**
 * Next.js Catch-All Proxy Router for Physics Wallah / Penpencil
 * Handles all requests dynamically, forwards cookies/authentication headers,
 * and appends CORS headers to prevent browser-side CORS violations.
 */
async function handleProxy(request: Request, pathStr: string) {
    const { searchParams } = new URL(request.url);

    const cleanPath = pathStr.replace(/^\//, '');
    const isPenpencil =
        cleanPath.startsWith('v1/') ||
        cleanPath.startsWith('v2/') ||
        cleanPath.startsWith('v3/') ||
        cleanPath.startsWith('oauth/') ||
        cleanPath.startsWith('batch-service/') ||
        cleanPath.includes('batch-service') ||
        cleanPath.includes('penpencil') ||
        cleanPath.startsWith('api/GetPdf') ||
        cleanPath.includes('GetPdf');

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
        // Skip headers that could interfere with upstream routing or host validation,
        // and strip Vercel proxy headers which can exceed uWebSockets header size limits.
        if (
            lowerKey === 'host' ||
            lowerKey === 'origin' ||
            lowerKey === 'referer' ||
            lowerKey === 'content-length' ||
            lowerKey === 'connection' ||
            lowerKey === 'x-api-key' ||
            lowerKey === 'cookie' ||
            lowerKey.startsWith('x-vercel-') ||
            lowerKey.startsWith('x-forwarded-')
        ) {
            return;
        }

        // For Penpencil, strip browser context headers (sec-*) to prevent 431 Request Header Fields Too Large.
        if (isPenpencil) {
            if (
                lowerKey.startsWith('sec-') ||
                lowerKey === 'priority' ||
                lowerKey === 'cache-control' ||
                lowerKey === 'pragma'
            ) {
                return;
            }
        } else {
            // Strip browser-specific fingerprint headers that we will explicitly override for pwthor.live
            if (
                lowerKey === 'user-agent' ||
                lowerKey.startsWith('sec-ch-ua') ||
                lowerKey.startsWith('sec-fetch-') ||
                lowerKey === 'accept-language' ||
                lowerKey === 'priority' ||
                lowerKey === 'cache-control' ||
                lowerKey === 'pragma' ||
                lowerKey === 'accept'
            ) {
                return;
            }
        }

        headersToSend.set(key, value);
    });

    let isUsingGlobalToken = false;

    // Set correct upstream headers
    if (isPenpencil) {
        headersToSend.set('Host', 'api.penpencil.co');
        headersToSend.set('Origin', 'https://www.pw.live');
        headersToSend.set('Referer', 'https://www.pw.live/');
        // Ensure a standard User-Agent is set for Penpencil if not already present
        if (!headersToSend.has('User-Agent')) {
            headersToSend.set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        }

        // Respect the user's logged-in token passed in Authorization header if present.
        // Otherwise, fall back to the database-managed global Penpencil token.
        const clientAuth = request.headers.get('authorization') || request.headers.get('Authorization');
        if (clientAuth) {
            headersToSend.set('Authorization', clientAuth);
        } else {
            const pwAuthToken = await getPwAuthToken();
            if (pwAuthToken) {
                headersToSend.set('Authorization', `Bearer ${pwAuthToken}`);
                isUsingGlobalToken = true;
            }
        }
    } else {
        // Set exact headers from user's curl to match cf_clearance browser signature
        headersToSend.set('Host', 'pwthor.live');
        headersToSend.set('Origin', 'https://pwthor.live');
        headersToSend.set('Referer', 'https://pwthor.live/study/batches');
        headersToSend.set('accept', '*/*');
        headersToSend.set('accept-language', 'en-GB,en-US;q=0.9,en;q=0.8');
        headersToSend.set('cache-control', 'no-cache');
        headersToSend.set('pragma', 'no-cache');
        headersToSend.set('priority', 'u=1, i');
        headersToSend.set('sec-ch-ua', '"Chromium";v="148", "Google Chrome";v="148", "Not/A)Brand";v="99"');
        headersToSend.set('sec-ch-ua-arch', '"x86"');
        headersToSend.set('sec-ch-ua-bitness', '"64"');
        headersToSend.set('sec-ch-ua-full-version', '"148.0.7778.169"');
        headersToSend.set('sec-ch-ua-mobile', '?0');
        headersToSend.set('sec-ch-ua-platform', '"Windows"');
        headersToSend.set('sec-ch-ua-platform-version', '"19.0.0"');
        headersToSend.set('sec-fetch-dest', 'empty');
        headersToSend.set('sec-fetch-mode', 'cors');
        headersToSend.set('sec-fetch-site', 'same-origin');
        headersToSend.set('user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36');

        // Parse client cookies and merge with DB configured cf_clearance and auth_token
        const incomingCookie = request.headers.get('cookie') || '';
        const cookieMap: Record<string, string> = {};

        incomingCookie.split(';').forEach(c => {
            const parts = c.trim().split('=');
            if (parts[0]) {
                cookieMap[parts[0].trim()] = parts.slice(1).join('=').trim();
            }
        });

        // Retrieve bypass cookies from DB configuration
        const cfClearance = await getPwCfClearance();
        const pwAuthToken = await getPwAuthToken();

        if (cfClearance && !cookieMap['cf_clearance']) cookieMap['cf_clearance'] = cfClearance;
        if (pwAuthToken && !cookieMap['auth_token']) cookieMap['auth_token'] = pwAuthToken;

        const mergedCookieString = Object.entries(cookieMap)
            .map(([name, value]) => `${name}=${value}`)
            .join('; ');

        if (mergedCookieString) {
            headersToSend.set('Cookie', mergedCookieString);
        }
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
        let response = await fetch(targetUrl.toString(), {
            method: request.method,
            headers: headersToSend,
            body: requestBody,
            signal: AbortSignal.timeout(30000),
        });

        // Dynamic auto-refresh for Penpencil API calls when expired
        if (isPenpencil) {
            let shouldRefresh = response.status === 401 || response.status === 403;

            // Penpencil often sends 200 OK but with error JSON in body!
            let responseData: ArrayBuffer | null = null;
            if (!shouldRefresh) {
                responseData = await response.clone().arrayBuffer();
                try {
                    const text = new TextDecoder().decode(responseData);
                    const json = JSON.parse(text);
                    if (
                        json.success === false &&
                        json.error &&
                        (json.error.status === 403 ||
                            json.error.status === 401 ||
                            json.error.message?.toLowerCase().includes('unauthorized'))
                    ) {
                        shouldRefresh = true;
                    }
                } catch (_) {}
            }

            if (shouldRefresh && isUsingGlobalToken) {
                console.log('[pw-proxy] Detected Penpencil authorization error. Attempting automatic token refresh...');
                const newToken = await refreshGlobalPwToken();
                if (newToken) {
                    // Update Authorization header and retry
                    headersToSend.set('Authorization', `Bearer ${newToken}`);
                    response = await fetch(targetUrl.toString(), {
                        method: request.method,
                        headers: headersToSend,
                        body: requestBody,
                        signal: AbortSignal.timeout(30000),
                    });
                }
            }
        }

        const responseHeaders = new Headers();

        // Copy upstream response headers
        response.headers.forEach((value, key) => {
            const lowerKey = key.toLowerCase();
            // Filter out CORS-related headers from upstream to avoid duplicates,
            // as well as compression and length headers since fetch/next decompress the payload automatically.
            if (
                lowerKey.startsWith('access-control-') ||
                lowerKey === 'content-encoding' ||
                lowerKey === 'content-length' ||
                lowerKey === 'transfer-encoding'
            ) {
                return;
            }
            responseHeaders.set(key, value);
        });

        // Set dynamic and highly permissive CORS headers for client access to support custom headers & preflight
        const origin = request.headers.get('Origin') || '*';
        const reqHeaders = request.headers.get('Access-Control-Request-Headers') || '*';

        responseHeaders.set('Access-Control-Allow-Origin', origin);
        responseHeaders.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, PATCH, DELETE');
        responseHeaders.set('Access-Control-Allow-Headers', reqHeaders);
        responseHeaders.set('Access-Control-Allow-Credentials', 'true');

        const data = await response.arrayBuffer();

        return new Response(data, {
            status: response.status,
            statusText: response.statusText,
            headers: responseHeaders,
        });

    } catch (err: any) {
        console.error(`[pw-proxy] Fetch error for ${targetUrl.toString()}:`, err.message);

        const origin = request.headers.get('Origin') || '*';
        return new Response(JSON.stringify({
            success: false,
            error: `Proxy failed to connect to upstream: ${err.message}`
        }), {
            status: 502,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': origin,
                'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, PUT, PATCH, DELETE',
                'Access-Control-Allow-Headers': '*',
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

export async function OPTIONS(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
    const origin = request.headers.get('Origin') || '*';
    const reqHeaders = request.headers.get('Access-Control-Request-Headers') || '*';

    return new Response(null, {
        status: 204,
        headers: {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, PUT, PATCH, DELETE',
            'Access-Control-Allow-Headers': reqHeaders,
            'Access-Control-Allow-Credentials': 'true',
            'Access-Control-Max-Age': '86400',
        }
    });
}
