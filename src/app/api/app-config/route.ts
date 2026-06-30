import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch all config key-value pairs (Public for app)
export async function GET() {
    try {
        const { data, error } = await supabaseAdmin.from('app_config').select('*');
        if (error) throw error;

        const config: Record<string, string> = {};
        for (const row of data || []) {
            config[row.key] = row.value;
        }

        const res = NextResponse.json({ success: true, data: config });
        res.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
        return res;
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// PATCH: Update one or more config keys (Admin only)
export async function PATCH(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();

            const updates = Object.entries(body).map(([key, value]) =>
                supabaseAdmin.from('app_config').upsert(
                    { key, value: String(value), updatedAt: new Date().toISOString() },
                    { onConflict: 'key' }
                )
            );

            const results = await Promise.all(updates);
            const failed = results.find((r) => r.error);
            if (failed?.error) throw failed.error;

            return NextResponse.json({ success: true });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
