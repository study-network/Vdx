import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET: Fetch all apps
export async function GET() {
    try {
        const { data: apps, error } = await supabaseAdmin.from('apps').select('*').order('createdAt', { ascending: false });
        if (error) throw error;

        return NextResponse.json({ success: true, count: apps?.length || 0, data: apps });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// POST: Add a new app
export async function POST(request: Request) {
    try {
        const data = await request.json();

        const { data: newDoc, error } = await supabaseAdmin.from('apps').insert({
            ...data,
            status: data.status || 'DRAFT'
        }).select().single();
        if (error) throw error;

        return NextResponse.json({ success: true, data: newDoc }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// DELETE: Remove an app by id
export async function DELETE(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

        const { error } = await supabaseAdmin.from('apps').delete().eq('id', id);
        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// PATCH: Update an app by id
export async function PATCH(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

        const body = await request.json();
        const { data: updated, error } = await supabaseAdmin.from('apps').update(body).eq('id', id).select().single();
        if (error) throw error;

        return NextResponse.json({ success: true, data: updated });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
