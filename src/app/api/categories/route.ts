import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam, sanitize } from '@/lib/api-auth';

/**
 * Categories API — Centralized Category Management
 *
 * GET    /api/categories          — List all active categories (public)
 * GET    /api/categories?all=true — List ALL categories including inactive (admin)
 * POST   /api/categories          — Create a new category (admin)
 * PATCH  /api/categories?id=...   — Update a category (admin)
 * DELETE /api/categories?id=...   — Delete a category (admin)
 */

// GET — Public: list active categories
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const showAll = searchParams.get('all') === 'true';

        let query = supabaseAdmin
            .from('categories')
            .select('id, name, slug, icon, sortOrder, isActive, createdAt')
            .order('sortOrder', { ascending: true });

        if (!showAll) {
            query = query.eq('isActive', true);
        }

        const { data, error } = await query;

        if (error) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }

        const res = NextResponse.json({ success: true, data: data || [] });
        if (!showAll) {
            res.headers.set('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');
        }
        return res;
    });
}

// POST — Admin: create a new category
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const body = await request.json();
        const name = sanitize(body.name, 100);
        const slug = sanitizeParam(body.slug)?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
        const icon = sanitize(body.icon, 100) || null;
        const sortOrder = parseInt(body.sortOrder) || 0;

        if (!name || !slug) {
            return NextResponse.json(
                { success: false, error: 'name and slug are required' },
                { status: 400 }
            );
        }

        // Check for duplicate slug
        const { data: existing } = await supabaseAdmin
            .from('categories')
            .select('id')
            .eq('slug', slug)
            .maybeSingle();

        if (existing) {
            return NextResponse.json(
                { success: false, error: 'A category with this slug already exists' },
                { status: 409 }
            );
        }

        const { data, error } = await supabaseAdmin
            .from('categories')
            .insert({ name, slug, icon, sortOrder, isActive: true })
            .select()
            .single();

        if (error) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }

        return NextResponse.json({ success: true, data }, { status: 201 });
    });
}

// PATCH — Admin: update a category
export async function PATCH(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const id = sanitizeParam(searchParams.get('id'));

        if (!id) {
            return NextResponse.json(
                { success: false, error: 'id is required' },
                { status: 400 }
            );
        }

        const body = await request.json();
        const updates: Record<string, any> = {};

        if (body.name !== undefined) updates.name = sanitize(body.name, 100);
        if (body.slug !== undefined) {
            updates.slug = sanitizeParam(body.slug)?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
        }
        if (body.icon !== undefined) updates.icon = sanitize(body.icon, 100) || null;
        if (body.sortOrder !== undefined) updates.sortOrder = parseInt(body.sortOrder) || 0;
        if (body.isActive !== undefined) updates.isActive = Boolean(body.isActive);

        if (Object.keys(updates).length === 0) {
            return NextResponse.json(
                { success: false, error: 'No fields to update' },
                { status: 400 }
            );
        }

        // Check slug uniqueness if changing slug
        if (updates.slug) {
            const { data: existing } = await supabaseAdmin
                .from('categories')
                .select('id')
                .eq('slug', updates.slug)
                .neq('id', id)
                .maybeSingle();

            if (existing) {
                return NextResponse.json(
                    { success: false, error: 'A category with this slug already exists' },
                    { status: 409 }
                );
            }
        }

        const { data, error } = await supabaseAdmin
            .from('categories')
            .update(updates)
            .eq('id', id)
            .select()
            .single();

        if (error) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }

        return NextResponse.json({ success: true, data });
    });
}

// DELETE — Admin: delete a category
export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const id = sanitizeParam(searchParams.get('id'));

        if (!id) {
            return NextResponse.json(
                { success: false, error: 'id is required' },
                { status: 400 }
            );
        }

        const { error } = await supabaseAdmin
            .from('categories')
            .delete()
            .eq('id', id);

        if (error) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }

        return NextResponse.json({ success: true, message: 'Category deleted' });
    });
}
