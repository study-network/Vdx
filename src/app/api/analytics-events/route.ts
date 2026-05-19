import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';
import { AUTH_RATE_LIMIT } from '@/lib/rate-limiter';

// POST: Public endpoint for app events (Rate limited)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const { type } = body;

            // 1. Register device
            if (type === 'register_device' && body.device) {
                const d = body.device;
                const { error } = await supabaseAdmin.from('devices').upsert(
                    {
                        device_id: d.device_id,
                        user_id: d.user_id,
                        device_name: d.device_name || '',
                        device_model: d.device_model || '',
                        os_version: d.os_version || '',
                        platform: d.platform || 'android',
                        app_version: d.app_version || '',
                        last_seen_at: new Date().toISOString(),
                    },
                    { onConflict: 'device_id' }
                );
                if (error) throw error;
                return NextResponse.json({ success: true });
            }

            // 2. Batch events
            if (type === 'batch_events' && Array.isArray(body.events)) {
                const rows = body.events.map((e: any) => ({
                    user_id: e.user_id || null,
                    device_id: e.device_id || null,
                    event_type: e.event_type || 'screen_view',
                    screen_name: e.screen_name || null,
                    action: e.action || null,
                    metadata: e.metadata || {},
                    app_version: e.app_version || '',
                    session_id: e.session_id || null,
                    created_at: e.created_at || new Date().toISOString(),
                }));
                const { error } = await supabaseAdmin.from('analytics_events').insert(rows);
                if (error) throw error;
                return NextResponse.json({ success: true, count: rows.length });
            }

            // 3. Crash report
            if (type === 'crash_report' && body.crash) {
                const c = body.crash;
                const { error } = await supabaseAdmin.from('crash_reports').insert({
                    user_id: c.user_id || null,
                    device_id: c.device_id || null,
                    device_name: c.device_name || '',
                    device_model: c.device_model || '',
                    os_version: c.os_version || '',
                    app_version: c.app_version || '',
                    error_message: c.error_message || 'Unknown error',
                    stack_trace: c.stack_trace || '',
                    screen_name: c.screen_name || '',
                    is_fatal: c.is_fatal || false,
                    metadata: c.metadata || {},
                });
                if (error) throw error;
                return NextResponse.json({ success: true });
            }

            return NextResponse.json({ success: false, error: 'Unknown event type' }, { status: 400 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { rateConfig: AUTH_RATE_LIMIT });
}

// GET: Query analytics data (Admin only)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const query = searchParams.get('q') || 'overview';
            const days = parseInt(searchParams.get('days') || '7');
            const since = new Date(Date.now() - days * 86400000).toISOString();

            if (query === 'overview') {
                // Bolt Performance Optimization:
                // Consolidated 7 independent Supabase queries into a single Promise.all call.
                // This eliminates a network waterfall and reduces Time To First Byte (TTFB).
                const [
                    devicesRes,
                    eventsRes,
                    crashesRes,
                    activeRes,
                    crashDataRes,
                    screenRes,
                    dailyRes
                ] = await Promise.all([
                    supabaseAdmin.from('devices').select('id', { count: 'exact', head: true }),
                    supabaseAdmin.from('analytics_events').select('id', { count: 'exact', head: true }).gte('created_at', since),
                    supabaseAdmin.from('crash_reports').select('id', { count: 'exact', head: true }).gte('created_at', since),
                    supabaseAdmin.from('analytics_events').select('user_id').gte('created_at', since),
                    supabaseAdmin.from('crash_reports').select('device_id').gte('created_at', since),
                    supabaseAdmin.from('analytics_events').select('screen_name').eq('event_type', 'screen_view').gte('created_at', since).not('screen_name', 'is', null),
                    supabaseAdmin.from('analytics_events').select('created_at').gte('created_at', since).order('created_at', { ascending: true })
                ]);

                const uniqueUsers = new Set((activeRes.data || []).map((e: any) => e.user_id).filter(Boolean));

                const crashDevices = new Set<string>();
                (crashDataRes.data || []).forEach((c: any) => { if (c.device_id) crashDevices.add(c.device_id); });
                const totalDevices = devicesRes.count || 1;
                const crashFreeRate = Math.round(((totalDevices - crashDevices.size) / totalDevices) * 100);

                const screenCounts: Record<string, number> = {};
                (screenRes.data || []).forEach((e: any) => {
                    if (e.screen_name) screenCounts[e.screen_name] = (screenCounts[e.screen_name] || 0) + 1;
                });
                const topScreens = Object.entries(screenCounts)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 10)
                    .map(([name, count]) => ({ name, count }));

                const dailyCounts: Record<string, number> = {};
                (dailyRes.data || []).forEach((e: any) => {
                    const day = e.created_at.substring(0, 10);
                    dailyCounts[day] = (dailyCounts[day] || 0) + 1;
                });

                return NextResponse.json({
                    success: true,
                    data: {
                        totalDevices: devicesRes.count || 0,
                        totalEvents: eventsRes.count || 0,
                        totalCrashes: crashesRes.count || 0,
                        activeUsers: uniqueUsers.size,
                        crashFreeRate,
                        topScreens,
                        dailyEvents: Object.entries(dailyCounts).map(([date, count]) => ({ date, count })),
                    },
                });
            }

            if (query === 'crashes') {
                const page = parseInt(searchParams.get('page') || '1');
                const limit = 50;
                const offset = (page - 1) * limit;

                const { data, count, error } = await supabaseAdmin
                    .from('crash_reports')
                    .select('*', { count: 'exact' })
                    .order('created_at', { ascending: false })
                    .range(offset, offset + limit - 1);
                if (error) throw error;

                return NextResponse.json({ success: true, data, total: count || 0, page });
            }

            if (query === 'devices') {
                const { data, count, error } = await supabaseAdmin
                    .from('devices')
                    .select('*', { count: 'exact' })
                    .order('last_seen_at', { ascending: false })
                    .limit(100);
                if (error) throw error;
                return NextResponse.json({ success: true, data, total: count || 0 });
            }

            return NextResponse.json({ success: false, error: 'Unknown query' }, { status: 400 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
