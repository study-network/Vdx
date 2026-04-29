import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET: Fetch all subjects for a batch (with chapters and content nested)
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const batchId = searchParams.get('batchId');

        if (!batchId) {
            return NextResponse.json({ success: false, error: 'batchId is required' }, { status: 400 });
        }

        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!uuidRegex.test(batchId)) {
            // It's an external ID, internal DB won't have it, and making querying will crash Postgres
            return NextResponse.json({ success: true, count: 0, data: [] });
        }

        // Fetch subjects with nested chapters and content
        const { data: subjects, error } = await supabaseAdmin
            .from('subjects')
            .select(`
                *,
                chapters (
                    *,
                    content (*)
                )
            `)
            .eq('batchId', batchId)
            .order('sortOrder', { ascending: true });

        if (error) throw error;

        // Sort chapters and content within each subject
        const sorted = (subjects || []).map((sub: any) => ({
            ...sub,
            chapters: (sub.chapters || [])
                .sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0))
                .map((ch: any) => ({
                    ...ch,
                    content: (ch.content || []).sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0))
                }))
        }));

        return NextResponse.json({ success: true, data: sorted });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// POST: Create a new subject for a batch
export async function POST(request: Request) {
    try {
        const body = await request.json();
        
        if (!body.batchId || !body.title) {
            return NextResponse.json({ success: false, error: 'batchId and title are required' }, { status: 400 });
        }

        const { data, error } = await supabaseAdmin
            .from('subjects')
            .insert({
                batchId: body.batchId,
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

// DELETE: Delete a subject
export async function DELETE(request: Request) {
    try {
        const body = await request.json();
        if (!body.id) return NextResponse.json({ success: false, error: 'id is required' }, { status: 400 });

        const { error } = await supabaseAdmin.from('subjects').delete().eq('id', body.id);
        if (error) throw error;
        return NextResponse.json({ success: true, message: 'Subject deleted' });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
