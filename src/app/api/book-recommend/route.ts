import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { sanitizeParam } from '@/lib/api-auth';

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
            'foundation': 'Foundation',
            'school': 'Boards',
            'other': 'Other',
        };
        const userCategory = fieldToCategoryMap[userField.toLowerCase()] || '';

        // Fetch ALL approved books in one query (efficient)
        const { data: allBooks, error } = await supabaseAdmin
            .from('books')
            .select('*')
            .eq('status', 'approved')
            .order('createdAt', { ascending: false });

        if (error) throw error;
        const books = allBooks || [];

        // ── Build recommendation sections ──

        // 1. "For You" — matches user's class + category
        const forYou = books.filter((b: any) => {
            const matchClass = userClass && b['class'] === userClass;
            const matchCategory = userCategory && b.category === userCategory;
            return matchClass || matchCategory;
        }).slice(0, 10);

        // 2. "Popular" — sorted by downloads
        const popular = [...books]
            .sort((a: any, b: any) => (parseInt(b.downloads || '0') - parseInt(a.downloads || '0')))
            .slice(0, 10);

        // 3. "New Arrivals" — latest 10
        const newArrivals = books.slice(0, 10);

        // 4. "New Edition" — bookType = 'New Edition'
        const newEdition = books
            .filter((b: any) => b.bookType === 'New Edition')
            .slice(0, 20);

        // 5. "Old Edition Gems" — bookType = 'Old Edition'
        const oldEdition = books
            .filter((b: any) => b.bookType === 'Old Edition')
            .slice(0, 20);

        // 6. "More for your class" — same class, different categories
        const moreForClass = userClass
            ? books.filter((b: any) => b['class'] === userClass && b.category !== userCategory).slice(0, 10)
            : [];

        // 7. "Strict Category + Class"
        const categoryClassBooks = (userClass && userCategory)
            ? books.filter((b: any) => b['class'] === userClass && b.category === userCategory).slice(0, 20)
            : [];

        return NextResponse.json({
            success: true,
            data: {
                forYou,
                popular,
                newArrivals,
                newEdition,
                oldEdition,
                moreForClass,
                categoryClassBooks,
                userClass,
                userCategory,
            },
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
