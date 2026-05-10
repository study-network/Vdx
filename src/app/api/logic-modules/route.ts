import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch all logic modules (Admin only)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { data: modules, error } = await supabaseAdmin
                .from('logic_modules')
                .select('*')
                .order('createdAt', { ascending: false });
            if (error) throw error;

            const { data: apps } = await supabaseAdmin.from('apps').select('logicModuleId');
            const usageCounts: Record<string, number> = {};
            (apps || []).forEach((app: any) => {
                if (app.logicModuleId) {
                    usageCounts[app.logicModuleId] = (usageCounts[app.logicModuleId] || 0) + 1;
                }
            });

            const enriched = (modules || []).map((m: any) => ({
                ...m,
                usageCount: usageCounts[m.id] || 0,
            }));

            return NextResponse.json({ success: true, data: enriched });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// POST: Create a new logic module (Admin only)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const { id, name, description, type, steps, contentSteps, defaultConfig } = body;

            if (!id || !name) {
                return NextResponse.json({ success: false, error: 'id and name are required' }, { status: 400 });
            }

            if (!/^[a-z0-9-]+$/.test(id)) {
                return NextResponse.json({ success: false, error: 'ID must be lowercase alphanumeric with dashes only' }, { status: 400 });
            }

            const { data: module, error } = await supabaseAdmin
                .from('logic_modules')
                .insert({
                    id,
                    name,
                    description: description || '',
                    type: type || 'direct',
                    steps: steps || [],
                    contentSteps: contentSteps || [],
                    defaultConfig: defaultConfig || {},
                })
                .select()
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data: module }, { status: 201 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
