import { NextResponse } from 'next/server';
import { securedHandler } from '@/lib/api-auth';

// POST: Proxy a test request to any external API with all headers
// This avoids CORS issues and sends ALL headers faithfully
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const { url, method, headers: customHeaders, request_body, auth_type, auth_config } = body;

            if (!url) {
                return NextResponse.json({ success: false, error: 'url is required' }, { status: 400 });
            }

            // Build headers — include ALL saved headers
            const fetchHeaders: Record<string, string> = {};

            // 1. Add all custom headers from the API entry
            if (customHeaders && typeof customHeaders === 'object') {
                for (const [key, value] of Object.entries(customHeaders)) {
                    if (typeof value === 'string' && value.trim()) {
                        fetchHeaders[key] = value;
                    }
                }
            }

            // 2. Add auth headers based on auth_type
            if (auth_type === 'bearer' || auth_type === 'jwt') {
                const token = auth_config?.token || '';
                if (token) fetchHeaders['authorization'] = `Bearer ${token}`;
            } else if (auth_type === 'api_key') {
                const headerName = auth_config?.header_name || 'x-api-key';
                const apiKey = auth_config?.api_key || '';
                if (apiKey) fetchHeaders[headerName] = apiKey;
            } else if (auth_type === 'custom_header') {
                // Custom auth headers are already in customHeaders
            }

            // 3. Ensure accept header exists
            if (!fetchHeaders['accept'] && !fetchHeaders['Accept']) {
                fetchHeaders['accept'] = 'application/json';
            }

            // 4. For POST/PUT/PATCH with body, ensure content-type
            const httpMethod = (method || 'GET').toUpperCase();
            let fetchBody: string | undefined;
            if (['POST', 'PUT', 'PATCH'].includes(httpMethod) && request_body) {
                if (!fetchHeaders['content-type'] && !fetchHeaders['Content-Type']) {
                    fetchHeaders['content-type'] = 'application/json';
                }
                fetchBody = typeof request_body === 'string' ? request_body : JSON.stringify(request_body);
            }

            // Remove browser-only headers that cause issues on server
            delete fetchHeaders['host'];
            delete fetchHeaders['Host'];

            const start = Date.now();
            const res = await fetch(url, {
                method: httpMethod,
                headers: fetchHeaders,
                body: fetchBody,
                signal: AbortSignal.timeout(20000),
            });
            const latency = Date.now() - start;

            // Try to parse response
            const contentType = res.headers.get('content-type') || '';
            let responseData: any;
            if (contentType.includes('json')) {
                try { responseData = await res.json(); } catch { responseData = await res.text(); }
            } else {
                responseData = await res.text();
            }

            // Safely truncate response for storage (max ~8KB)
            let truncated: any;
            if (typeof responseData === 'object' && responseData !== null) {
                const fullStr = JSON.stringify(responseData);
                if (fullStr.length <= 8000) {
                    truncated = responseData;
                } else {
                    // Safe truncation: keep top-level structure, truncate large nested values
                    try {
                        const safe: Record<string, any> = {};
                        for (const [k, v] of Object.entries(responseData)) {
                            const valStr = JSON.stringify(v);
                            if (valStr.length > 2000) {
                                if (Array.isArray(v)) {
                                    safe[k] = v.slice(0, 3); // Keep first 3 items of large arrays
                                    safe[`_${k}_truncated`] = `${v.length} total items, showing first 3`;
                                } else {
                                    safe[k] = valStr.substring(0, 500) + '...[truncated]';
                                }
                            } else {
                                safe[k] = v;
                            }
                        }
                        truncated = safe;
                    } catch {
                        truncated = { raw: fullStr.substring(0, 3000), _note: 'Response truncated' };
                    }
                }
            } else {
                truncated = { raw: String(responseData).substring(0, 3000) };
            }

            // Detect encryption
            const isEncrypted = typeof responseData === 'object'
                && typeof responseData?.data === 'string'
                && /^[0-9a-f]{16,}:[0-9a-f]{32,}$/i.test(responseData.data);

            return NextResponse.json({
                success: true,
                status: res.status,
                ok: res.ok,
                latency,
                is_encrypted: isEncrypted,
                response: truncated,
                headers_sent: Object.keys(fetchHeaders).length,
            });
        } catch (error: any) {
            return NextResponse.json({
                success: false,
                error: error.message || 'Request failed',
                status: 0,
                latency: 0,
            }, { status: 200 }); // Return 200 so client can read the error
        }
    }, { adminOnly: true });
}
