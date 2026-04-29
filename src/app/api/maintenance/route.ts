import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET: Check maintenance status for a section
// Usage: /api/maintenance?section=books
export async function GET(request: Request) {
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
}

// PATCH: Toggle maintenance mode
// Body: { section: "books", enabled: true/false, message?: "..." }
export async function PATCH(request: Request) {
    try {
        const body = await request.json();
        const section = body.section || 'books';
        const enabled = body.enabled ?? false;
        const message = body.message || '';

        // Upsert — create if not exists, update if exists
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
}
