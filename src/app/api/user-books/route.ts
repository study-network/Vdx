import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch books uploaded by a specific user
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const userId = searchParams.get('userId');

        if (!userId || typeof userId !== 'string' || userId.length > 128) {
            return NextResponse.json(
                { success: false, error: 'Valid userId is required' },
                { status: 400 }
            );
        }

        // Sanitize: only allow alphanumeric, hyphens, underscores
        const sanitizedUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
        if (sanitizedUserId !== userId) {
            return NextResponse.json(
                { success: false, error: 'Invalid userId format' },
                { status: 400 }
            );
        }

        const { data: books, error } = await supabaseAdmin
            .from('books')
            .select('id, title, author, coverUrl, category, class, status, createdAt, downloads, rating, bookType')
            .eq('uploadedBy', sanitizedUserId)
            .order('createdAt', { ascending: false });

        if (error) throw error;

        return NextResponse.json({
            success: true,
            data: books || [],
            total: books?.length || 0,
        });
    }, { requireVxToken: true });
}
