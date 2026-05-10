import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch individual app by ID (Public)
export async function GET(request: Request, context: any) {
    return securedHandler(request, async () => {
        try {
            const { id } = await context.params;
            const { data: app, error } = await supabaseAdmin.from('apps').select('*').eq('id', id).single();
            if (error) throw error;
            return NextResponse.json({ success: true, data: app });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    });
}

// PATCH: Update an individual app (Admin only)
export async function PATCH(request: Request, context: any) {
    return securedHandler(request, async () => {
        try {
            const { id } = await context.params;
            const data = await request.json();

            const { data: updatedApp, error } = await supabaseAdmin
                .from('apps')
                .update(data)
                .eq('id', id)
                .select()
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data: updatedApp });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// DELETE: Delete an app (Admin only)
export async function DELETE(request: Request, context: any) {
    return securedHandler(request, async () => {
        try {
            const { id } = await context.params;
            const { error } = await supabaseAdmin.from('apps').delete().eq('id', id);
            if (error) throw error;
            return NextResponse.json({ success: true, message: 'App deleted successfully' });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
