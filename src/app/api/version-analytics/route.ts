import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// POST: App reports its version on startup
export async function POST(request: Request) {
    try {
        const body = await request.json();
        const userId = body.userId?.toString()?.trim();
        const appVersion = body.appVersion?.toString()?.trim();
        const buildNumber = body.buildNumber?.toString()?.trim() || '1';
        const deviceModel = body.deviceModel?.toString()?.substring(0, 100) || 'unknown';
        const osVersion = body.osVersion?.toString()?.substring(0, 50) || 'unknown';
        const platform = body.platform?.toString()?.trim() || 'android';

        if (!userId || !appVersion) {
            return NextResponse.json(
                { success: false, error: 'userId and appVersion are required' },
                { status: 400 }
            );
        }

        // Validate version format
        if (!/^\d+\.\d+\.\d+$/.test(appVersion)) {
            return NextResponse.json(
                { success: false, error: 'Invalid version format' },
                { status: 400 }
            );
        }

        // Upsert user session
        const { error } = await supabaseAdmin
            .from('user_sessions')
            .upsert(
                {
                    user_id: userId,
                    app_version: appVersion,
                    build_number: buildNumber,
                    device_model: deviceModel,
                    os_version: osVersion,
                    platform,
                    last_seen: new Date().toISOString(),
                },
                { onConflict: 'user_id' }
            );

        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        console.error('[version-analytics] Error:', error.message);
        return NextResponse.json(
            { success: false, error: 'Internal error' },
            { status: 500 }
        );
    }
}

// GET: Fetch version distribution stats for admin dashboard
export async function GET() {
    try {
        // Version distribution
        const { data: sessions, error: sessError } = await supabaseAdmin
            .from('user_sessions')
            .select('app_version, build_number, platform, last_seen');

        if (sessError) throw sessError;

        const allSessions = sessions || [];

        // ⚡ Bolt Optimization: Single-pass iteration to calculate distributions and active users.
        // Prevents O(N*5) multi-iterations and caches Date parsing.
        const versionMap: Record<string, number> = {};
        const platformMap: Record<string, number> = {};
        let active24h = 0;
        let active7d = 0;
        let active30d = 0;

        const now = Date.now();
        const MS_IN_24H = 24 * 60 * 60 * 1000;
        const MS_IN_7D = 7 * MS_IN_24H;
        const MS_IN_30D = 30 * MS_IN_24H;

        for (let i = 0; i < allSessions.length; i++) {
            const s = allSessions[i];

            // Version distribution
            const v = s.app_version || 'unknown';
            versionMap[v] = (versionMap[v] || 0) + 1;

            // Platform distribution
            const p = s.platform || 'unknown';
            platformMap[p] = (platformMap[p] || 0) + 1;

            // Active users
            if (s.last_seen) {
                const diff = now - new Date(s.last_seen).getTime();
                if (diff < MS_IN_24H) active24h++;
                if (diff < MS_IN_7D) active7d++;
                if (diff < MS_IN_30D) active30d++;
            }
        }

        const versionDistribution = Object.entries(versionMap)
            .map(([version, count]) => ({ version, count }))
            .sort((a, b) => b.count - a.count);

        return NextResponse.json({
            success: true,
            data: {
                totalUsers: allSessions.length,
                active24h,
                active7d,
                active30d,
                versionDistribution,
                platformDistribution: Object.entries(platformMap).map(
                    ([platform, count]) => ({ platform, count })
                ),
            },
        });
    } catch (error: any) {
        console.error('[version-analytics] GET error:', error.message);
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 500 }
        );
    }
}
