import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch all chapters (Public)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const subjectId = searchParams.get('subjectId');

            let query = supabaseAdmin.from('chapters').select('*').order('orderIndex', { ascending: true });
            if (subjectId) {
                query = query.eq('subjectId', subjectId);
            }

            const { data: chapters, error } = await query;
            if (error) throw error;

            return NextResponse.json({ success: true, count: chapters?.length || 0, data: chapters });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    });
}

// POST: Add a new chapter (Admin only)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const { data: newDoc, error } = await supabaseAdmin.from('chapters').insert(body).select().single();
            if (error) throw error;

            return NextResponse.json({ success: true, data: newDoc }, { status: 201 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
