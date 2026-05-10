import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: List all API connectors (Admin only)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { data, error } = await supabaseAdmin
                .from('api_connectors')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;
            return NextResponse.json({ success: true, data: data || [] });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// POST: Create a new API connector (Admin only)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const name = body.name?.toString()?.trim();
            const baseUrl = body.base_url?.toString()?.trim();

            if (!name || !baseUrl) {
                return NextResponse.json({ success: false, error: 'name and base_url are required' }, { status: 400 });
            }

            try { new URL(baseUrl); } catch {
                return NextResponse.json({ success: false, error: 'Invalid base_url format' }, { status: 400 });
            }

            const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

            const { data, error } = await supabaseAdmin
                .from('api_connectors')
                .insert({
                    name,
                    slug,
                    base_url: baseUrl,
                    auth_type: body.auth_type || 'none',
                    auth_config: body.auth_config || {},
                    health_endpoint: body.health_endpoint || null,
                    field_mappings: body.field_mappings || {},
                    is_active: body.is_active ?? true,
                })
                .select()
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// PUT: Update an API connector (Admin only)
export async function PUT(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const id = body.id?.toString()?.trim();
            if (!id) {
                return NextResponse.json({ success: false, error: 'id is required' }, { status: 400 });
            }

            const updateData: Record<string, any> = { updated_at: new Date().toISOString() };
            if (body.name) updateData.name = body.name;
            if (body.base_url) {
                try { new URL(body.base_url); } catch {
                    return NextResponse.json({ success: false, error: 'Invalid base_url' }, { status: 400 });
                }
                updateData.base_url = body.base_url;
            }
            if (body.auth_type) updateData.auth_type = body.auth_type;
            if (body.auth_config) updateData.auth_config = body.auth_config;
            if (body.health_endpoint !== undefined) updateData.health_endpoint = body.health_endpoint;
            if (body.field_mappings) updateData.field_mappings = body.field_mappings;
            if (body.is_active !== undefined) updateData.is_active = body.is_active;

            const { data, error } = await supabaseAdmin
                .from('api_connectors')
                .update(updateData)
                .eq('id', id)
                .select()
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// DELETE: Remove an API connector (Admin only)
export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');
            if (!id) {
                return NextResponse.json({ success: false, error: 'id is required' }, { status: 400 });
            }

            const { error } = await supabaseAdmin
                .from('api_connectors')
                .delete()
                .eq('id', id);

            if (error) throw error;
            return NextResponse.json({ success: true, message: 'Connector deleted' });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
