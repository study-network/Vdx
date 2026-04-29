import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET: Fetch individual app by ID
export async function GET(request: Request, context: any) {
    try {
        const { id } = await context.params;
        const { data: app, error } = await supabaseAdmin.from('apps').select('*').eq('id', id).single();
        
        if (error) throw error;
        
        return NextResponse.json({ success: true, data: app });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// PATCH: Update an individual app (e.g. updating navConfig, apiConfig, or basic info)
export async function PATCH(request: Request, context: any) {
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
}

// DELETE: Delete an app
export async function DELETE(request: Request, context: any) {
    try {
        const { id } = await context.params;
        const { error } = await supabaseAdmin.from('apps').delete().eq('id', id);

        if (error) throw error;

        return NextResponse.json({ success: true, message: 'App deleted successfully' });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
