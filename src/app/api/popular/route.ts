import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET: Fetch Popular Test Series
export async function GET() {
    try {
        // Fetch from tests collection, ordered by enrolledStudents descending, limit to 5
        const { data: tests, error } = await supabaseAdmin.from('tests').select('*').order('enrolledStudents', { ascending: false }).limit(5);
        if (error) throw error;

        return NextResponse.json({ success: true, count: tests?.length || 0, data: tests });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
