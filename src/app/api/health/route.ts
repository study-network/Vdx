import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getUpstreamBaseUrl } from '@/lib/upstream';

interface HealthResult {
    name: string;
    url: string;
    status: 'healthy' | 'unhealthy' | 'promo' | 'timeout' | 'error';
    latencyMs: number;
    httpStatus?: number;
    isJson: boolean;
    error?: string;
    checkedAt: string;
}

async function checkEndpoint(name: string, url: string): Promise<HealthResult> {
    const start = Date.now();
    const checkedAt = new Date().toISOString();

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        const res = await fetch(url, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        });
        clearTimeout(timeout);

        const latencyMs = Date.now() - start;
        const contentType = res.headers.get('content-type') || '';
        const isJson = contentType.includes('application/json');
        const httpStatus = res.status;

        // Check for promo/HTML response
        if (!isJson) {
            const text = await res.text().catch(() => '');
            const isPromo =
                text.includes('<html') ||
                text.includes('<!DOCTYPE') ||
                text.includes('<script') ||
                text.includes('promo') ||
                text.includes('redirect');

            return {
                name,
                url,
                status: isPromo ? 'promo' : 'unhealthy',
                latencyMs,
                httpStatus,
                isJson: false,
                error: isPromo
                    ? 'Promo/HTML content detected instead of JSON API'
                    : 'Response is not JSON',
                checkedAt,
            };
        }

        if (!res.ok) {
            return {
                name,
                url,
                status: 'unhealthy',
                latencyMs,
                httpStatus,
                isJson: true,
                error: `HTTP ${httpStatus}`,
                checkedAt,
            };
        }

        // Validate JSON structure
        const data = await res.json().catch(() => null);
        if (!data) {
            return {
                name,
                url,
                status: 'unhealthy',
                latencyMs,
                httpStatus,
                isJson: false,
                error: 'Failed to parse JSON',
                checkedAt,
            };
        }

        return {
            name,
            url,
            status: 'healthy',
            latencyMs,
            httpStatus,
            isJson: true,
            checkedAt,
        };
    } catch (err: any) {
        const latencyMs = Date.now() - start;
        const isTimeout =
            err.name === 'AbortError' || err.message?.includes('abort');

        return {
            name,
            url,
            status: isTimeout ? 'timeout' : 'error',
            latencyMs,
            isJson: false,
            error: isTimeout ? 'Request timed out (8s)' : err.message,
            checkedAt,
        };
    }
}

// GET: Run health checks on all configured APIs
export async function GET() {
    try {
        // 1. Get the current upstream URL
        const upstreamUrl = await getUpstreamBaseUrl();

        // 2. Get any additional API connectors from DB
        const { data: connectors } = await supabaseAdmin
            .from('api_connectors')
            .select('name, slug, base_url, health_endpoint, is_active')
            .eq('is_active', true);

        // 3. Build list of endpoints to check
        const checks: { name: string; url: string }[] = [];

        // Only add upstream if configured
        if (upstreamUrl) {
            checks.push({ name: 'Primary Upstream API', url: upstreamUrl });
        } else {
            // Add a synthetic "not configured" result instead of failing
            checks.push({ name: 'Primary Upstream API', url: 'not-configured' });
        }

        (connectors || []).forEach((c) => {
            const healthUrl = c.health_endpoint
                ? `${c.base_url.replace(/\/+$/, '')}/${c.health_endpoint.replace(/^\/+/, '')}`
                : c.base_url;
            checks.push({ name: c.name, url: healthUrl });
        });

        // 4. Run all checks in parallel
        const results = await Promise.all(
            checks.map((c) => checkEndpoint(c.name, c.url))
        );

        // 5. Log results to DB (fire and forget)
        const logEntries = results.map((r) => ({
            api_name: r.name,
            base_url: r.url,
            status: r.status,
            latency_ms: r.latencyMs,
            response_status: r.httpStatus || null,
            error_message: r.error || null,
            is_json: r.isJson,
            checked_at: r.checkedAt,
        }));

        void supabaseAdmin
            .from('api_health_log')
            .insert(logEntries);

        // 6. Also update connectors with latest health status
        const updatePromises = results
            .map((r) => {
                const connector = (connectors || []).find(
                    (c) => c.name === r.name
                );
                if (connector) {
                    return supabaseAdmin
                        .from('api_connectors')
                        .update({
                            last_health_check: r.checkedAt,
                            last_health_status: r.status,
                        })
                        .eq('slug', connector.slug);
                }
                return null;
            })
            .filter(Boolean);

        void Promise.all(updatePromises);

        // 7. Get recent health history (last 24h)
        const oneDayAgo = new Date(
            Date.now() - 24 * 60 * 60 * 1000
        ).toISOString();
        const { data: history } = await supabaseAdmin
            .from('api_health_log')
            .select('api_name, status, latency_ms, checked_at')
            .gte('checked_at', oneDayAgo)
            .order('checked_at', { ascending: false })
            .limit(100);

        // Calculate uptime percentage per API
        const uptimeMap: Record<
            string,
            { total: number; healthy: number; avgLatency: number }
        > = {};
        (history || []).forEach((h) => {
            if (!uptimeMap[h.api_name]) {
                uptimeMap[h.api_name] = {
                    total: 0,
                    healthy: 0,
                    avgLatency: 0,
                };
            }
            uptimeMap[h.api_name].total++;
            if (h.status === 'healthy') uptimeMap[h.api_name].healthy++;
            uptimeMap[h.api_name].avgLatency += h.latency_ms || 0;
        });

        const uptimeStats = Object.entries(uptimeMap).map(
            ([name, stats]) => ({
                name,
                uptimePercent:
                    stats.total > 0
                        ? Math.round((stats.healthy / stats.total) * 100)
                        : 0,
                avgLatencyMs:
                    stats.total > 0
                        ? Math.round(stats.avgLatency / stats.total)
                        : 0,
                checksCount: stats.total,
            })
        );

        return NextResponse.json({
            success: true,
            data: {
                current: results,
                uptime24h: uptimeStats,
                historyCount: (history || []).length,
            },
        });
    } catch (error: any) {
        console.error('[health] Error:', error.message);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
