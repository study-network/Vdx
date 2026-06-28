import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch all promotions (banners)
// Optional query param: ?section_id=home|app_detail
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const sectionId = searchParams.get('section_id');

            let query = supabaseAdmin
                .from('banners')
                .select('*')
                .order('sort_order', { ascending: true });

            // Filter by section_id only if provided
            if (sectionId) {
                query = query.eq('section_id', sectionId);
            }

            const { data: banners, error } = await query;
                
            if (error) throw error;
            const res = NextResponse.json({ success: true, count: banners?.length || 0, data: banners });
            res.headers.set('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
            return res;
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
                section_id: data.section_id || 'home',  // default to home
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
