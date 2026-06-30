import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';

/**
 * Book Download API — EXP-Gated
 * POST /api/book-download { bookId, userId }
 * 
 * Costs:
 *   - New Edition: 25 EXP
 *   - Old Edition: 20 EXP
 *   - Re-download (already purchased): FREE
 */

export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const bookId = sanitizeParam(body.bookId);
            const userId = sanitizeParam(body.userId);

            if (!bookId || !userId) {
                return NextResponse.json({ success: false, error: 'bookId and userId required' }, { status: 400 });
            }

            // 1. Check if user already downloaded this book (free re-download)
            const { data: existingDownload } = await supabaseAdmin
                .from('book_downloads')
                .select('id')
                .eq('bookId', bookId)
                .eq('userId', userId)
                .maybeSingle();

            // 2. Get book details
            const { data: book, error: bookError } = await supabaseAdmin
                .from('books')
                .select('id, title, bookType, fileUrl, downloads')
                .eq('id', bookId)
                .single();

            if (bookError || !book) {
                return NextResponse.json({ success: false, error: 'Book not found' }, { status: 404 });
            }

            if (!book.fileUrl) {
                return NextResponse.json({ success: false, error: 'No file available for this book' }, { status: 400 });
            }

            // Free re-download
            if (existingDownload) {
                return NextResponse.json({
                    success: true,
                    data: {
                        fileUrl: book.fileUrl,
                        expSpent: 0,
                        redownload: true,
                        message: 'Free re-download',
                    },
                });
            }

            // 3. Calculate EXP cost
            const expCost = book.bookType === 'Old Edition' ? 20 : 25;

            // 4. Get user's total EXP across all apps
            const { data: userExpRecords } = await supabaseAdmin
                .from('user_exp')
                .select('appId, xp')
                .eq('userId', userId);

            const totalExp = (userExpRecords || []).reduce((sum: number, r: any) => sum + (r.xp || 0), 0);

            if (totalExp < expCost) {
                return NextResponse.json({
                    success: false,
                    error: 'Insufficient EXP',
                    data: {
                        required: expCost,
                        available: totalExp,
                        deficit: expCost - totalExp,
                    },
                }, { status: 403 });
            }

            // 5. Deduct EXP — distribute across user's app records proportionally
            // Simple approach: deduct from the app with the most XP first
            const sortedExpRecords = [...(userExpRecords || [])]
                .sort((a: any, b: any) => (b.xp || 0) - (a.xp || 0));

            let remaining = expCost;
            for (const record of sortedExpRecords) {
                if (remaining <= 0) break;
                const deduct = Math.min(remaining, record.xp || 0);
                if (deduct > 0) {
                    await supabaseAdmin
                        .from('user_exp')
                        .update({ xp: (record.xp || 0) - deduct })
                        .eq('userId', userId)
                        .eq('appId', record.appId);
                    remaining -= deduct;
                }
            }

            // 6. Record the download
            await supabaseAdmin
                .from('book_downloads')
                .insert({ bookId, userId, expSpent: expCost });

            // 7. Increment book download count
            await supabaseAdmin
                .from('books')
                .update({ downloads: (parseInt(book.downloads || '0') + 1).toString() })
                .eq('id', bookId);

            return NextResponse.json({
                success: true,
                data: {
                    fileUrl: book.fileUrl,
                    expSpent: expCost,
                    remainingExp: totalExp - expCost,
                    redownload: false,
                },
            });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { rateConfig: HEAVY_RATE_LIMIT, requireVxToken: true });
}

// GET: Check download status
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const bookId = sanitizeParam(searchParams.get('bookId'));
        const userId = sanitizeParam(searchParams.get('userId'));

        if (!bookId || !userId) {
            return NextResponse.json({ success: false, error: 'bookId and userId required' }, { status: 400 });
        }

        const { data: download } = await supabaseAdmin
            .from('book_downloads')
            .select('id, expSpent, createdAt')
            .eq('bookId', bookId)
            .eq('userId', userId)
            .maybeSingle();

        // Get user's total EXP
        const { data: userExpRecords } = await supabaseAdmin
            .from('user_exp')
            .select('xp')
            .eq('userId', userId);
        const totalExp = (userExpRecords || []).reduce((sum: number, r: any) => sum + (r.xp || 0), 0);

        return NextResponse.json({
            success: true,
            data: {
                alreadyDownloaded: !!download,
                download: download || null,
                totalExp,
            },
        });
    }, { requireVxToken: true });
}
