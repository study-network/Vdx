import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET: Fetch all config key-value pairs
export async function GET() {
    try {
        const { data, error } = await supabaseAdmin.from('app_config').select('*');
        if (error) throw error;

        // Convert array of {key, value} to a single object
        const config: Record<string, string> = {};
        for (const row of data || []) {
            config[row.key] = row.value;
        }

        return NextResponse.json({ success: true, data: config });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// PATCH: Update one or more config keys
export async function PATCH(request: Request) {
    try {
        const body = await request.json();
        // body = { key: value, key2: value2, ... }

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
}
