import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch all Test Series (Public)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { data: tests, error } = await supabaseAdmin.from('tests').select('*').order('createdAt', { ascending: false });
            if (error) throw error;
            return NextResponse.json({ success: true, count: tests?.length || 0, data: tests });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    });
}

// POST: Add a new test series (Admin only)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const data = await request.json();
            const { data: newDoc, error } = await supabaseAdmin.from('tests').insert({
                ...data,
                status: data.status || 'Upcoming',
                enrolledStudents: 0
            }).select().single();
            
            if (error) throw error;
            return NextResponse.json({ success: true, data: newDoc }, { status: 201 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// DELETE: Remove a test by id (Admin only)
export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');
            if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

            const { error } = await supabaseAdmin.from('tests').delete().eq('id', id);
            if (error) throw error;
            return NextResponse.json({ success: true });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// PATCH: Update a test by id (Admin only)
export async function PATCH(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');
            if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

            const body = await request.json();
            const { data: updated, error } = await supabaseAdmin.from('tests').update(body).eq('id', id).select().single();
            if (error) throw error;
            return NextResponse.json({ success: true, data: updated });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
