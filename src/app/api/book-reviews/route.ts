import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';

/**
 * Book Reviews API
 * GET  /api/book-reviews?bookId=xxx           — Fetch all reviews (Public)
 * POST /api/book-reviews { bookId, userId, rating, review, userName } — Submit review (Secured)
 */

// GET: Fetch reviews for a book (Secured)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const bookId = sanitizeParam(searchParams.get('bookId'));

            if (!bookId) {
                return NextResponse.json({ success: false, error: 'bookId required' }, { status: 400 });
            }

            const { data: reviews, error } = await supabaseAdmin
                .from('book_reviews')
                .select('*')
                .eq('bookId', bookId)
                .order('createdAt', { ascending: false });

            if (error) throw error;

            return NextResponse.json({ success: true, data: reviews || [] });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { requireVxToken: true });
}

// POST: Submit a review (Secured)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const bookId = sanitizeParam(body.bookId);
            const userId = sanitizeParam(body.userId);
            const rating = parseInt(body.rating);
            const review = sanitizeParam(body.review || '');
            const userName = sanitizeParam(body.userName || 'Anonymous');

            if (!bookId || !userId) {
                return NextResponse.json({ success: false, error: 'bookId and userId required' }, { status: 400 });
            }
            if (isNaN(rating) || rating < 1 || rating > 5) {
                return NextResponse.json({ success: false, error: 'Rating must be 1-5' }, { status: 400 });
            }
            if (review && review.length > 500) {
                return NextResponse.json({ success: false, error: 'Review must be under 500 characters' }, { status: 400 });
            }

            // Upsert review (one per user per book)
            const { data: newReview, error } = await supabaseAdmin
                .from('book_reviews')
                .upsert(
                    { bookId, userId, rating, review, userName, createdAt: new Date().toISOString() },
                    { onConflict: 'bookId,userId' }
                )
                .select()
                .single();

            if (error) throw error;

            // Update aggregate on books table
            const { data: allReviews } = await supabaseAdmin
                .from('book_reviews')
                .select('rating')
                .eq('bookId', bookId);

            if (allReviews && allReviews.length > 0) {
                const avgRating = allReviews.reduce((sum: number, r: any) => sum + r.rating, 0) / allReviews.length;
                await supabaseAdmin
                    .from('books')
                    .update({
                        avgRating: Math.round(avgRating * 100) / 100,
                        reviewCount: allReviews.length,
                        rating: avgRating.toFixed(1),
                    })
                    .eq('id', bookId);
            }

            return NextResponse.json({ success: true, data: newReview });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { rateConfig: HEAVY_RATE_LIMIT, requireVxToken: true });
}
