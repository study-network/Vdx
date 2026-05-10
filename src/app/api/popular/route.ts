import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch Popular Test Series (Public)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            // Fetch from tests collection, ordered by enrolledStudents descending, limit to 5
            const { data: tests, error } = await supabaseAdmin.from('tests').select('*').order('enrolledStudents', { ascending: false }).limit(5);
            if (error) throw error;

            return NextResponse.json({ success: true, count: tests?.length || 0, data: tests });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    });
}
