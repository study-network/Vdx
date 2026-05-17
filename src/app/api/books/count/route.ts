import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch total count of approved books (Public)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        // Use exact true to only count without fetching rows
        const { count, error } = await supabaseAdmin
            .from('books')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'approved');

        if (error) throw error;

        return NextResponse.json({ success: true, count: count || 0 });
    });
}
