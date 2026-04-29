import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// POST: Create content (lecture/notes/dpp) under a chapter
export async function POST(request: Request) {
    try {
        const body = await request.json();

        if (!body.chapterId || !body.title || !body.type) {
            return NextResponse.json({ success: false, error: 'chapterId, title, and type are required' }, { status: 400 });
        }

        const { data, error } = await supabaseAdmin
            .from('content')
            .insert({
                chapterId: body.chapterId,
                title: body.title,
                type: body.type, // lecture, notes, dpp
                url: body.url || '',
                duration: body.duration || '',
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
        const { error } = await supabaseAdmin.from('content').delete().eq('id', body.id);
        if (error) throw error;
        return NextResponse.json({ success: true, message: 'Content deleted' });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
