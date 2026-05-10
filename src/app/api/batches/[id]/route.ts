import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch a single batch (Public)
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
    return securedHandler(request, async () => {
        try {
            const { id } = await params;
            const { data: batch, error } = await supabaseAdmin.from('batches').select('*').eq('id', id).single();
            if (error) throw error;
            return NextResponse.json({ success: true, data: batch });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    });
}

// PATCH: Update a batch (Admin only)
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
    return securedHandler(request, async () => {
        try {
            const { id } = await params;
            const body = await request.json();
            const { data: updated, error } = await supabaseAdmin.from('batches').update(body).eq('id', id).select().single();
            if (error) throw error;
            return NextResponse.json({ success: true, data: updated });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// DELETE: Delete a batch (Admin only)
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
    return securedHandler(request, async () => {
        try {
            const { id } = await params;
            const { error } = await supabaseAdmin.from('batches').delete().eq('id', id);
            if (error) throw error;
            return NextResponse.json({ success: true, message: 'Batch deleted' });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
