import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

export const dynamic = 'force-dynamic';

// GET: Check latest app version info (PUBLIC — used by Flutter client on startup)
export async function GET() {
    try {
        const { data, error } = await supabaseAdmin
            .from('app_version')
            .select('*')
            .eq('app', 'vidyax')
            .maybeSingle();

        if (error) throw error;

        return NextResponse.json({
            success: true,
            data: data ?? {
                latestVersion: '1.0.0',
                forceUpdate: false,
                downloadUrl: '',
                features: [],
                message: '',
            },
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// PATCH: Update version info from admin
export async function PATCH(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            // Fetch existing to prevent overwriting with undefined on partial updates (like toggle)
            const { data: existing } = await supabaseAdmin
                .from('app_version')
                .select('*')
                .eq('app', 'vidyax')
                .maybeSingle();

            const payload = {
                app: 'vidyax',
                latestVersion: body.latestVersion ?? existing?.latestVersion ?? '1.0.0',
                forceUpdate: body.forceUpdate !== undefined 
                    ? (body.forceUpdate === true || body.forceUpdate === 'true')
                    : (existing?.forceUpdate ?? false),
                downloadUrl: body.downloadUrl ?? existing?.downloadUrl ?? '',
                features: body.features ?? existing?.features ?? [],
                message: body.message ?? existing?.message ?? '',
                updatedAt: new Date().toISOString(),
            };

            const { data, error } = await supabaseAdmin
                .from('app_version')
                .upsert(payload, { onConflict: 'app' })
                .select()
                .single();

            if (error) throw error;

            return NextResponse.json({ success: true, data });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
