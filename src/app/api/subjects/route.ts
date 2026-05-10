import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch all subjects (Public)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const batchId = searchParams.get('batchId');

            let query = supabaseAdmin.from('subjects').select('*').order('orderIndex', { ascending: true });
            if (batchId) {
                query = query.eq('batchId', batchId);
            }

            const { data: subjects, error } = await query;
            if (error) throw error;

            return NextResponse.json({ success: true, count: subjects?.length || 0, data: subjects });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    });
}

// POST: Add a new subject (Admin only)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const { data: newDoc, error } = await supabaseAdmin.from('subjects').insert(body).select().single();
            if (error) throw error;
            return NextResponse.json({ success: true, data: newDoc }, { status: 201 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// DELETE: Remove a subject (Admin only)
export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');
            if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

            const { error } = await supabaseAdmin.from('subjects').delete().eq('id', id);
            if (error) throw error;

            return NextResponse.json({ success: true });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// PATCH: Update a subject (Admin only)
export async function PATCH(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');
            if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

            const body = await request.json();
            const { data: updated, error } = await supabaseAdmin.from('subjects').update(body).eq('id', id).select().single();
            if (error) throw error;

            return NextResponse.json({ success: true, data: updated });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
