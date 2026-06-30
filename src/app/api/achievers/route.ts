import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch all Top Achievers (Public)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { data: achievers, error } = await supabaseAdmin.from('achievers').select('*').order('rank', { ascending: true });
            if (error) throw error;
            const res = NextResponse.json({ success: true, count: achievers?.length || 0, data: achievers });
            res.headers.set('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');
            return res;
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    });
}

// POST: Add a new Top Achiever (Admin only)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const data = await request.json();
            const { data: newDoc, error } = await supabaseAdmin.from('achievers').insert(data).select().single();
            if (error) throw error;
            return NextResponse.json({ success: true, data: newDoc }, { status: 201 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// DELETE: Remove an achiever by id (Admin only)
export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');
            if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

            const { error } = await supabaseAdmin.from('achievers').delete().eq('id', id);
            if (error) throw error;
            return NextResponse.json({ success: true });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// PATCH: Update an achiever by id (Admin only)
export async function PATCH(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');
            if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

            const body = await request.json();
            const { data: updated, error } = await supabaseAdmin.from('achievers').update(body).eq('id', id).select().single();
            if (error) throw error;
            return NextResponse.json({ success: true, data: updated });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
