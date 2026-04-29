import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

// GET: Fetch books
// ?status=all   → returns all books (admin panel usage)
// ?status=pending → returns only pending books
// Default (no param) → returns only 'approved' books (Flutter app usage)
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const statusFilter = searchParams.get('status');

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
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// POST: Add a new book
// If 'source' is 'user', book is saved as 'pending' for admin approval.
// If 'source' is 'admin' or unset, book is saved as 'approved'.
export async function POST(request: Request) {
    try {
        const data = await request.json();

        // Validate basic required fields
        if (!data.title || !data.author) {
            return NextResponse.json({ success: false, error: 'Title and author are required' }, { status: 400 });
        }

        // Determine status based on source
        const source = data.source || 'admin';
        const status = source === 'user' ? 'pending' : 'approved';

        // Remove 'source' from data before inserting
        const { source: _, ...insertData } = data;
        insertData.status = status;

        const { data: newDoc, error } = await supabaseAdmin.from('books').insert(insertData).select().single();
        if (error) throw error;

        return NextResponse.json({ success: true, data: newDoc, status: status }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// DELETE: Remove a book by id
export async function DELETE(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

        const { error } = await supabaseAdmin.from('books').delete().eq('id', id);
        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// PATCH: Update a book by id (used for approval, edits, etc.)
export async function PATCH(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

        const body = await request.json();
        const { data: updated, error } = await supabaseAdmin.from('books').update(body).eq('id', id).select().single();
        if (error) throw error;

        return NextResponse.json({ success: true, data: updated });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
