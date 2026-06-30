import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { sanitizeParam } from '@/lib/api-auth';

// Simple in-memory cache for Serverless warm invocations
let cachedBooks: any[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Book Recommendation Algorithm API
 * Returns personalized book sections based on user's class & fieldOfStudy
 * 
 * GET /api/book-recommend?userId=xxx
 * PUBLIC endpoint — no auth needed
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const userId = sanitizeParam(searchParams.get('userId'));

        // Fetch user preferences if userId provided
        let userClass = '';
        let userField = '';
        if (userId) {
            const { data: user } = await supabaseAdmin
                .from('users')
                .select('class, fieldOfStudy')
                .eq('id', userId)
                .maybeSingle();
            if (user) {
                userClass = (user as any)['class'] || '';
                userField = (user as any)['fieldOfStudy'] || '';
            }
        }

        // Map fieldOfStudy to book category
        const fieldToCategoryMap: Record<string, string> = {
            'jee': 'JEE',
            'neet': 'NEET',
            'cuet': 'CUET',
            'upsc': 'UPSC',
            'foundation': 'Foundation',
            'school': 'Boards',
            'boards': 'Boards',
            'other': 'Other',
        };
        const userCategory = fieldToCategoryMap[userField.toLowerCase()] || '';

        // Fetch ALL approved books (efficiently via memory cache and restricted columns)
        const now = Date.now();
        if (!cachedBooks || now - cacheTimestamp > CACHE_TTL) {
            const { data: allBooks, error } = await supabaseAdmin
                .from('books')
                .select('id, title, author, coverUrl, rating, downloads, class, category, bookType, createdAt, status')
                .eq('status', 'approved')
                .order('createdAt', { ascending: false });

            if (error) throw error;
            cachedBooks = allBooks || [];
            cacheTimestamp = now;
            console.log('[Cache] Fetched and cached', cachedBooks.length, 'books from Supabase');
        }

        const books = cachedBooks || [];

        // ── Build recommendation sections ──

        // Helper: prioritize user's category, then fill with others (no duplicates)
        function prioritized(list: any[], limit: number): any[] {
            if (!userCategory) return list.slice(0, limit);
            const matching = list.filter((b: any) => b.category === userCategory);
            const others = list.filter((b: any) => b.category !== userCategory);
            return [...matching, ...others].slice(0, limit);
        }

        // 1. "For You" — strictly matches user's class AND category
        const forYou = books.filter((b: any) => {
            const matchClass = userClass && b['class'] === userClass;
            const matchCategory = userCategory && b.category === userCategory;
            return matchClass && matchCategory;
        }).slice(0, 10);

        // 2. "Popular" — sorted by downloads, user's category first
        const popularSorted = [...books]
            .sort((a: any, b: any) => (parseInt(b.downloads || '0') - parseInt(a.downloads || '0')));
        const popular = prioritized(popularSorted, 15);

        // 3. "New Arrivals" — latest books, user's category first
        const newArrivals = prioritized(books, 15);

        // 4. "New Edition" — bookType = 'New Edition', user's category first
        const allNewEdition = books.filter((b: any) => b.bookType === 'New Edition');
        const newEdition = prioritized(allNewEdition, 20);

        // 5. "Old Edition Gems" — bookType = 'Old Edition', user's category first
        const allOldEdition = books.filter((b: any) => b.bookType === 'Old Edition');
        const oldEdition = prioritized(allOldEdition, 20);

        // 6. "More for your class" — same class, different categories
        const moreForClass = userClass
            ? books.filter((b: any) => b['class'] === userClass && b.category !== userCategory).slice(0, 10)
            : [];

        const res = NextResponse.json({
            success: true,
            data: {
                forYou,
                popular,
                newArrivals,
                newEdition,
                oldEdition,
                moreForClass,
                userClass,
                userCategory,
            },
        });
        res.headers.set('Cache-Control', 'public, s-maxage=1200, stale-while-revalidate=2400');
        return res;
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
