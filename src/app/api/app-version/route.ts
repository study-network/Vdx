import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Check latest app version info
export async function GET(request: Request) {
    return securedHandler(request, async () => {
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
    });
}

// PATCH: Update version info from admin
export async function PATCH(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const payload = {
                app: 'vidyax',
                latestVersion: body.latestVersion,
                forceUpdate: body.forceUpdate ?? false,
                downloadUrl: body.downloadUrl ?? '',
                features: body.features ?? [],
                message: body.message ?? '',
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
