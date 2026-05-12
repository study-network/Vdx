import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, isAdminSession, handleError } from '@/lib/api-auth';

// GET: Fetch books (Public/Admin)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const statusFilter = searchParams.get('status');
        const bookId = searchParams.get('bookId');

        // Single book detail mode
        if (bookId) {
            const { data: book, error } = await supabaseAdmin
                .from('books')
                .select('*')
                .eq('id', bookId)
                .single();
            if (error) return handleError(error);
            return NextResponse.json({ success: true, data: book });
        }

        // If requesting admin-only views, check for admin session
        if (statusFilter === 'all' || statusFilter === 'pending') {
            const isAdmin = await isAdminSession();
            if (!isAdmin) {
                return NextResponse.json({ success: false, error: 'Admin access required for this view' }, { status: 401 });
            }
        }

        let query = supabaseAdmin.from('books').select('*').order('createdAt', { ascending: false });

        if (statusFilter === 'all') {
            // Admin: return everything
        } else if (statusFilter === 'pending') {
            query = query.eq('status', 'pending');
        } else {
            // Default: only approved books for the app
            query = query.eq('status', 'approved');
        }

        const { data: books, error } = await query;
        if (error) throw error;

        return NextResponse.json({ success: true, count: books?.length || 0, data: books });
    });
}

// POST: Add a new book (Public/Admin)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const data = await request.json();

        if (!data.title || !data.author) {
            return NextResponse.json({ success: false, error: 'Title and author are required' }, { status: 400 });
        }

        const source = data.source || 'admin';
        const status = source === 'user' ? 'pending' : 'approved';

        const { source: _, ...insertData } = data;
        insertData.status = status;

        const { data: newDoc, error } = await supabaseAdmin.from('books').insert(insertData).select().single();
        if (error) throw error;

        return NextResponse.json({ success: true, data: newDoc, status: status }, { status: 201 });
    });
}

// DELETE: Remove a book by id (Admin only)
export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

        const { error } = await supabaseAdmin.from('books').delete().eq('id', id);
        if (error) throw error;

        return NextResponse.json({ success: true });
    }, { adminOnly: true }); // Only admins can delete
}

// PATCH: Update a book by id (Admin only)
export async function PATCH(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

        const body = await request.json();
        const { data: updated, error } = await supabaseAdmin.from('books').update(body).eq('id', id).select().single();
        if (error) throw error;

        return NextResponse.json({ success: true, data: updated });
    }, { adminOnly: true }); // Only admins can update (approve/edit)
}
