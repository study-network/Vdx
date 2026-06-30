import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';

/**
 * Book Bookmarks API
 * GET  /api/book-bookmarks?userId=xxx                — Get all bookmarked books for a user
 * GET  /api/book-bookmarks?bookId=xxx&userId=xxx     — Check if a specific book is bookmarked
 * POST /api/book-bookmarks { bookId, userId }        — Toggle bookmark on/off
 */

// GET: Get bookmarks (Secured)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const userId = sanitizeParam(searchParams.get('userId'));
            const bookId = sanitizeParam(searchParams.get('bookId'));

            if (!userId) {
                return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 });
            }

            // Check specific book bookmark status
            if (bookId) {
                const { data: bookmark } = await supabaseAdmin
                    .from('book_bookmarks')
                    .select('id')
                    .eq('bookId', bookId)
                    .eq('userId', userId)
                    .maybeSingle();

                return NextResponse.json({
                    success: true,
                    data: { isBookmarked: !!bookmark },
                });
            }

            // Get all bookmarked books for user (with full book details)
            const { data: bookmarks, error } = await supabaseAdmin
                .from('book_bookmarks')
                .select('bookId, createdAt')
                .eq('userId', userId)
                .order('createdAt', { ascending: false });

            if (error) throw error;

            const bookIds = (bookmarks || []).map((b: any) => b.bookId);

            if (bookIds.length === 0) {
                return NextResponse.json({ success: true, data: [] });
            }

            // Fetch full book details for all bookmarked books
            const { data: books, error: booksError } = await supabaseAdmin
                .from('books')
                .select('*')
                .in('id', bookIds)
                .eq('status', 'approved');

            if (booksError) throw booksError;

            return NextResponse.json({
                success: true,
                data: books || [],
            });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { requireVxToken: true });
}

// POST: Toggle bookmark (Secured)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const bookId = sanitizeParam(body.bookId);
            const userId = sanitizeParam(body.userId);

            if (!bookId || !userId) {
                return NextResponse.json({ success: false, error: 'bookId and userId required' }, { status: 400 });
            }

            // Check if already bookmarked
            const { data: existing } = await supabaseAdmin
                .from('book_bookmarks')
                .select('id')
                .eq('bookId', bookId)
                .eq('userId', userId)
                .maybeSingle();

            let isBookmarked: boolean;

            if (existing) {
                // Remove bookmark
                await supabaseAdmin.from('book_bookmarks').delete().eq('id', existing.id);
                isBookmarked = false;
            } else {
                // Add bookmark
                await supabaseAdmin.from('book_bookmarks').insert({ bookId, userId });
                isBookmarked = true;
            }

            return NextResponse.json({
                success: true,
                data: { isBookmarked },
            });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { rateConfig: HEAVY_RATE_LIMIT, requireVxToken: true });
}
