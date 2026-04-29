import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET: Fetch all Quick Buttons
export async function GET() {
    try {
        const { data: buttons, error } = await supabaseAdmin.from('quick_buttons').select('*').order('createdAt', { ascending: true });
        if (error) throw error;

        return NextResponse.json({ success: true, count: buttons?.length || 0, data: buttons });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// POST: Add a new Quick Button
export async function POST(request: Request) {
    try {
        const data = await request.json();

        const { data: newDoc, error } = await supabaseAdmin.from('quick_buttons').insert(data).select().single();
        if (error) throw error;

        return NextResponse.json({ success: true, data: newDoc }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
