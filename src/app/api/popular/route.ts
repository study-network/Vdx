import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch Popular Test Series (PUBLIC - no auth needed)
export async function GET(request: Request) {
    try {
        const { data: tests, error } = await supabaseAdmin.from('tests').select('*').order('enrolledStudents', { ascending: false }).limit(5);
        if (error) throw error;

        const res = NextResponse.json({ success: true, count: tests?.length || 0, data: tests });
        res.headers.set('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');
        return res;
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
