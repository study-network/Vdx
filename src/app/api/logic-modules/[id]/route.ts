import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET: Get a single module by ID
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const { data: module, error } = await supabaseAdmin
            .from('logic_modules')
            .select('*')
            .eq('id', id)
            .single();

        if (error || !module) {
            return NextResponse.json({ success: false, error: 'Module not found' }, { status: 404 });
        }

        return NextResponse.json({ success: true, data: module });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// PATCH: Update a module
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const body = await req.json();

        // Only allow updating specific fields
        const allowed: Record<string, any> = {};
        if (body.name !== undefined) allowed.name = body.name;
        if (body.description !== undefined) allowed.description = body.description;
        if (body.type !== undefined) allowed.type = body.type;
        if (body.steps !== undefined) allowed.steps = body.steps;
        if (body.contentSteps !== undefined) allowed.contentSteps = body.contentSteps;
        if (body.defaultConfig !== undefined) allowed.defaultConfig = body.defaultConfig;

        if (Object.keys(allowed).length === 0) {
            return NextResponse.json({ success: false, error: 'No valid fields to update' }, { status: 400 });
        }

        const { data: updated, error } = await supabaseAdmin
            .from('logic_modules')
            .update(allowed)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;
        return NextResponse.json({ success: true, data: updated });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// DELETE: Delete a module (only if not in use)
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;

        // Check if any app is using this module
        const { data: apps } = await supabaseAdmin
            .from('apps')
            .select('id, title')
            .eq('logicModuleId', id);

        if (apps && apps.length > 0) {
            const appNames = apps.map((a: any) => a.title).join(', ');
            return NextResponse.json({
                success: false,
                error: `Cannot delete: module is used by ${apps.length} app(s): ${appNames}`
            }, { status: 409 });
        }

        const { error } = await supabaseAdmin
            .from('logic_modules')
            .delete()
            .eq('id', id);

        if (error) throw error;
        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
