import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: List all saved APIs (with optional tag filter)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const tag = searchParams.get('tag');

            let query = supabaseAdmin
                .from('api_gallery')
                .select('*')
                .order('created_at', { ascending: false });

            if (tag) {
                query = query.contains('tags', [tag]);
            }

            const { data, error } = await query;
            if (error) throw error;
            return NextResponse.json({ success: true, data: data || [] });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// POST: Add a new API to the gallery
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const name = body.name?.toString()?.trim();
            const url = body.url?.toString()?.trim();

            if (!name || !url) {
                return NextResponse.json({ success: false, error: 'name and url are required' }, { status: 400 });
            }

            // Validate URL format
            try { new URL(url); } catch {
                return NextResponse.json({ success: false, error: 'Invalid url format' }, { status: 400 });
            }

            const { data, error } = await supabaseAdmin
                .from('api_gallery')
                .insert({
                    name,
                    url,
                    method: body.method || 'GET',
                    tags: body.tags || [],
                    auth_type: body.auth_type || 'none',
                    auth_config: body.auth_config || {},
                    headers: body.headers || {},
                    request_body: body.request_body || null,
                    is_encrypted: body.is_encrypted || false,
                    response_format: body.response_format || 'json',
                    description: body.description || '',
                })
                .select()
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data }, { status: 201 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}

// PUT: Update an API entry or save test results
export async function PUT(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const id = body.id?.toString()?.trim();
            if (!id) {
                return NextResponse.json({ success: false, error: 'id is required' }, { status: 400 });
            }

            const updateData: Record<string, any> = { updated_at: new Date().toISOString() };

            // Normal field updates
            if (body.name) updateData.name = body.name;
            if (body.url) {
                try { new URL(body.url); } catch {
                    return NextResponse.json({ success: false, error: 'Invalid url' }, { status: 400 });
                }
                updateData.url = body.url;
            }
            if (body.tags) updateData.tags = body.tags;
            if (body.auth_type) updateData.auth_type = body.auth_type;
            if (body.auth_config) updateData.auth_config = body.auth_config;
            if (body.is_encrypted !== undefined) updateData.is_encrypted = body.is_encrypted;
            if (body.response_format) updateData.response_format = body.response_format;
            if (body.description !== undefined) updateData.description = body.description;
            if (body.method) updateData.method = body.method;
            if (body.headers !== undefined) updateData.headers = body.headers;
            if (body.request_body !== undefined) updateData.request_body = body.request_body;

            // Test result updates
            if (body.last_tested_at) updateData.last_tested_at = body.last_tested_at;
            if (body.last_test_status) updateData.last_test_status = body.last_test_status;
            if (body.last_test_latency_ms !== undefined) updateData.last_test_latency_ms = body.last_test_latency_ms;
            if (body.last_test_response !== undefined) updateData.last_test_response = body.last_test_response;

            const { data, error } = await supabaseAdmin
                .from('api_gallery')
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

// DELETE: Remove an API from the gallery
export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const id = searchParams.get('id');
            if (!id) {
                return NextResponse.json({ success: false, error: 'id is required' }, { status: 400 });
            }

            const { error } = await supabaseAdmin
                .from('api_gallery')
                .delete()
                .eq('id', id);

            if (error) throw error;
            return NextResponse.json({ success: true, message: 'API removed from gallery' });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
