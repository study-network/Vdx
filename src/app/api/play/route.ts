import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';
import { autoDecrypt } from '@/lib/decrypt';

/**
 * Unified Video Playback API
 * 
 * Reads the app's assigned Logic Module from DB, executes its pipeline steps
 * sequentially, and returns a standardized response for the Flutter player.
 * 
 * Query params: appId, batchId, childId, subjectId (varies by module)
 * 
 * Response:
 * {
 *   success: true,
 *   data: {
 *     type: "dash_drm" | "direct" | "hls",
 *     hls: { url },
 *     dash: { url, drmDetails: { keys: [{ kid, key }] } }
 *   }
 * }
 */

async function fetchJson(url: string, method = 'GET', body?: any, timeoutMs = 15000): Promise<any> {
    const opts: RequestInit = {
        method,
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'Content-Type': 'application/json' },
    };
    if (body && method === 'POST') opts.body = JSON.stringify(body);

    const res = await fetch(url, opts);
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Upstream ${res.status}: ${text.substring(0, 200)}`);
    }
    return res.json();
}

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const appId = sanitizeParam(searchParams.get('appId'));

        if (!appId) {
            return NextResponse.json({ success: false, error: 'appId is required' }, { status: 400 });
        }

        // 1. Get app and its module
        const { data: app, error: appErr } = await supabaseAdmin
            .from('apps')
            .select('logicModuleId, apiConfig')
            .eq('id', appId)
            .maybeSingle();

        if (appErr || !app?.logicModuleId) {
            return NextResponse.json({
                success: false,
                error: !app?.logicModuleId ? 'No logic module assigned to this app' : 'App not found'
            }, { status: 404 });
        }

        const { data: module, error: modErr } = await supabaseAdmin
            .from('logic_modules')
            .select('*')
            .eq('id', app.logicModuleId)
            .maybeSingle();

        if (modErr || !module) {
            return NextResponse.json({ success: false, error: 'Logic module not found' }, { status: 404 });
        }

        const steps = module.steps || [];
        if (steps.length === 0) {
            return NextResponse.json({ success: false, error: 'Module has no pipeline steps' }, { status: 400 });
        }

        // 2. Collect all query params as pipeline context
        const context: Record<string, string> = {};
        searchParams.forEach((value, key) => {
            if (key !== 'appId') {
                context[key] = sanitizeParam(value) || '';
            }
        });

        console.log(`[play] App=${appId}, Module=${module.id}, Context=`, context);

        // 3. Execute pipeline steps sequentially
        const results: Record<string, any> = {};

        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];
            console.log(`[play] Step ${i + 1}/${steps.length}: ${step.name} (${step.id})`);

            try {
                // Build URL with param substitution
                let stepUrl = step.url || '';
                const params = step.params || [];

                // Build query string from params
                const queryParts: string[] = [];
                for (const param of params) {
                    // Check context first (from query params), then from previous step results
                    const value = context[param] || results[param] || '';
                    if (value) {
                        queryParts.push(`${encodeURIComponent(param)}=${encodeURIComponent(value)}`);
                    }
                }

                if (queryParts.length > 0) {
                    stepUrl += (stepUrl.includes('?') ? '&' : '?') + queryParts.join('&');
                }

                console.log(`[play] Step ${i + 1} URL: ${stepUrl.substring(0, 120)}...`);

                // Execute
                const method = step.method || 'GET';
                let response = await fetchJson(stepUrl, method);

                // Auto-decrypt if encrypted
                if (step.isEncrypted) {
                    response = await autoDecrypt(response);
                }

                // Extract output keys
                const responseData = step.responseKey ? response[step.responseKey] : response;
                const outputData = Array.isArray(responseData) ? responseData[0] : responseData;

                if (outputData && typeof outputData === 'object') {
                    for (const key of (step.outputKeys || [])) {
                        if (outputData[key] !== undefined) {
                            results[key] = outputData[key];
                        }
                    }
                } else if (typeof outputData === 'string') {
                    // If single string result, assign to first output key
                    if (step.outputKeys?.[0]) {
                        results[step.outputKeys[0]] = outputData;
                    }
                }

                console.log(`[play] Step ${i + 1} results:`, Object.keys(results).join(', '));
            } catch (stepError: any) {
                console.warn(`[play] Step ${i + 1} (${step.id}) failed:`, stepError.message);
                // For non-first steps (e.g., DRM), failure is non-fatal
                if (i === 0) {
                    return NextResponse.json({
                        success: false,
                        error: `Pipeline step "${step.name}" failed: ${stepError.message}`
                    }, { status: 502 });
                }
            }
        }

        // 4. Build standardized response based on module type
        const mpdUrl = results.url || '';
        const signedUrl = results.signedUrl || '';
        const fullMpdUrl = mpdUrl + signedUrl;
        const fullHlsUrl = fullMpdUrl.replace('master.mpd', 'master.m3u8');
        const kid = results.kid || '';
        const key = results.key || '';

        if (module.type === 'drm_clearkey') {
            return NextResponse.json({
                success: true,
                data: {
                    type: 'dash_drm',
                    hls: { url: fullHlsUrl },
                    dash: {
                        url: fullMpdUrl,
                        drmDetails: {
                            keys: kid && key ? [{ kid, key }] : [],
                        },
                    },
                },
            });
        }

        // Direct or other types
        return NextResponse.json({
            success: true,
            data: {
                type: module.type || 'direct',
                url: fullMpdUrl || results.url || '',
                hls: fullHlsUrl ? { url: fullHlsUrl } : undefined,
                dash: fullMpdUrl ? { url: fullMpdUrl } : undefined,
            },
        });

    }, { rateConfig: HEAVY_RATE_LIMIT });
}
