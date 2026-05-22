import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';

/**
 * Censorship / Exception Words Admin Endpoint
 * Protected: Admin Only
 */
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { data: words, error } = await supabaseAdmin
            .from('study_group_censorship')
            .select('*')
            .order('word', { ascending: true });

        if (error) throw error;
        return NextResponse.json({ success: true, data: words || [] });
    }, { adminOnly: true });
}

export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const body = await request.json();
        const word = sanitizeParam(body.word)?.trim().toLowerCase();

        if (!word) {
            return NextResponse.json({ success: false, error: 'Word is required' }, { status: 400 });
        }

        const { data, error } = await supabaseAdmin
            .from('study_group_censorship')
            .insert({ word })
            .select()
            .single();

        if (error) {
            // Gracefully handle duplicate key constraint
            if (error.code === '23505') {
                return NextResponse.json({ success: false, error: 'Word already exists in censorship database' }, { status: 400 });
            }
            throw error;
        }

        return NextResponse.json({ success: true, data });
    }, { adminOnly: true });
}

export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const id = sanitizeParam(searchParams.get('id'));

        if (!id) {
            return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });
        }

        const { error } = await supabaseAdmin
            .from('study_group_censorship')
            .delete()
            .eq('id', id);

        if (error) throw error;
        return NextResponse.json({ success: true });
    }, { adminOnly: true });
}
