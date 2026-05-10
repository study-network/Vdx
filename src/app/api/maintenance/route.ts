import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Check maintenance status for a section (Public)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const section = searchParams.get('section') || 'books';

            const { data, error } = await supabaseAdmin
                .from('maintenance')
                .select('*')
                .eq('section', section)
                .maybeSingle();

            if (error) throw error;

            return NextResponse.json({
                success: true,
                maintenance: data?.enabled ?? false,
                message: data?.message || '',
            });
        } catch (error: any) {
            return NextResponse.json({ success: false, maintenance: true, error: error.message }, { status: 500 });
        }
    });
}

// PATCH: Toggle maintenance mode (Admin only)
export async function PATCH(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const section = body.section || 'books';
            const enabled = body.enabled ?? false;
            const message = body.message || '';

            const { data, error } = await supabaseAdmin
                .from('maintenance')
                .upsert(
                    { section, enabled, message, updatedAt: new Date().toISOString() },
                    { onConflict: 'section' }
                )
                .select()
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
