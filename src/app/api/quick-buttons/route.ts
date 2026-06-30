import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch all Quick Buttons (PUBLIC - no auth needed)
export async function GET(request: Request) {
    try {
        const { data: buttons, error } = await supabaseAdmin.from('quick_buttons').select('*').order('createdAt', { ascending: true });
        if (error) throw error;
        const res = NextResponse.json({ success: true, count: buttons?.length || 0, data: buttons });
        res.headers.set('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');
        return res;
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// POST: Add a new Quick Button (Admin only)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const data = await request.json();
            const { data: newDoc, error } = await supabaseAdmin.from('quick_buttons').insert(data).select().single();
            if (error) throw error;
            return NextResponse.json({ success: true, data: newDoc }, { status: 201 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
