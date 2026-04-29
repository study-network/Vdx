import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// POST: Create a new chapter under a subject
export async function POST(request: Request) {
    try {
        const body = await request.json();

        if (!body.subjectId || !body.title) {
            return NextResponse.json({ success: false, error: 'subjectId and title are required' }, { status: 400 });
        }

        const { data, error } = await supabaseAdmin
            .from('chapters')
            .insert({
                subjectId: body.subjectId,
                title: body.title,
                sortOrder: body.sortOrder || 0,
            })
            .select()
            .single();

        if (error) throw error;
        return NextResponse.json({ success: true, data }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function DELETE(request: Request) {
    try {
        const body = await request.json();
        if (!body.id) return NextResponse.json({ success: false, error: 'id is required' }, { status: 400 });
        const { error } = await supabaseAdmin.from('chapters').delete().eq('id', body.id);
        if (error) throw error;
        return NextResponse.json({ success: true, message: 'Chapter deleted' });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
