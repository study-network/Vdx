import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// DELETE: Remove a promotion
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
    return securedHandler(request, async () => {
        try {
            const resolvedParams = await params;
            const { id } = resolvedParams;
            const { error } = await supabaseAdmin.from('banners').delete().eq('id', id);
            
            if (error) throw error;
            return NextResponse.json({ success: true, message: 'Promotion deleted' });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// PUT: Update a promotion
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
    return securedHandler(request, async () => {
        try {
            const resolvedParams = await params;
            const { id } = resolvedParams;
            const data = await request.json();
            
            const payload: any = {};
            if (data.image_url !== undefined) payload.image_url = data.image_url;
            if (data.link_url !== undefined) payload.link_url = data.link_url;
            if (data.is_active !== undefined) payload.is_active = data.is_active;
            if (data.sort_order !== undefined) payload.sort_order = data.sort_order;

            const { data: updatedDoc, error } = await supabaseAdmin
                .from('banners')
                .update(payload)
                .eq('id', id)
                .select()
                .single();
                
            if (error) throw error;
            return NextResponse.json({ success: true, data: updatedDoc });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
