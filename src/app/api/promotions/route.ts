import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch all promotions (banners)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { data: banners, error } = await supabaseAdmin
                .from('banners')
                .select('*')
                .order('sort_order', { ascending: true });
                
            if (error) throw error;
            return NextResponse.json({ success: true, count: banners?.length || 0, data: banners });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    });
}

// POST: Add a new promotion
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const data = await request.json();
            
            // Basic validation
            if (!data.image_url) {
                return NextResponse.json({ success: false, error: 'image_url is required' }, { status: 400 });
            }

            const payload = {
                image_url: data.image_url,
                link_url: data.link_url || null,
                is_active: data.is_active ?? true,
                sort_order: data.sort_order ?? 0,
            };

            const { data: newDoc, error } = await supabaseAdmin
                .from('banners')
                .insert(payload)
                .select()
                .single();
                
            if (error) throw error;
            return NextResponse.json({ success: true, data: newDoc }, { status: 201 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
