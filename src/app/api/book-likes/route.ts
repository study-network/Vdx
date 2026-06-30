import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';

/**
 * Book Likes API
 * GET  /api/book-likes?bookId=xxx&userId=xxx — Get user's like status
 * POST /api/book-likes { bookId, userId, type } — Toggle like/dislike
 */

// GET: Get like status for a book (Secured)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const bookId = sanitizeParam(searchParams.get('bookId'));
            const userId = sanitizeParam(searchParams.get('userId'));

            if (!bookId) {
                return NextResponse.json({ success: false, error: 'bookId required' }, { status: 400 });
            }

            // Get aggregate counts
            const { data: likes } = await supabaseAdmin
                .from('book_likes')
                .select('type')
                .eq('bookId', bookId);

            const likeCount = (likes || []).filter((l: any) => l.type === 'like').length;
            const dislikeCount = (likes || []).filter((l: any) => l.type === 'dislike').length;

            // Get user's own like status
            let userLikeType: string | null = null;
            if (userId) {
                const { data: userLike } = await supabaseAdmin
                    .from('book_likes')
                    .select('type')
                    .eq('bookId', bookId)
                    .eq('userId', userId)
                    .maybeSingle();
                userLikeType = userLike?.type || null;
            }

            return NextResponse.json({
                success: true,
                data: { likeCount, dislikeCount, userLikeType },
            });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { requireVxToken: true });
}

// POST: Toggle like/dislike (Secured)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const bookId = sanitizeParam(body.bookId);
            const userId = sanitizeParam(body.userId);
            const type = sanitizeParam(body.type); // 'like' or 'dislike'

            if (!bookId || !userId) {
                return NextResponse.json({ success: false, error: 'bookId and userId required' }, { status: 400 });
            }
            if (type !== 'like' && type !== 'dislike') {
                return NextResponse.json({ success: false, error: 'type must be "like" or "dislike"' }, { status: 400 });
            }

            // Check if user already has a reaction
            const { data: existing } = await supabaseAdmin
                .from('book_likes')
                .select('id, type')
                .eq('bookId', bookId)
                .eq('userId', userId)
                .maybeSingle();

            if (existing) {
                if (existing.type === type) {
                    // Same type = remove (un-like / un-dislike)
                    await supabaseAdmin.from('book_likes').delete().eq('id', existing.id);
                } else {
                    // Different type = switch
                    await supabaseAdmin.from('book_likes').update({ type }).eq('id', existing.id);
                }
            } else {
                // New reaction
                await supabaseAdmin.from('book_likes').insert({ bookId, userId, type });
            }

            // Update aggregate counts on books table
            const { data: allLikes } = await supabaseAdmin
                .from('book_likes')
                .select('type')
                .eq('bookId', bookId);

            const likeCount = (allLikes || []).filter((l: any) => l.type === 'like').length;
            const dislikeCount = (allLikes || []).filter((l: any) => l.type === 'dislike').length;

            await supabaseAdmin
                .from('books')
                .update({ likeCount, dislikeCount })
                .eq('id', bookId);

            return NextResponse.json({
                success: true,
                data: { likeCount, dislikeCount },
            });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { rateConfig: HEAVY_RATE_LIMIT, requireVxToken: true });
}
