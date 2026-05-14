import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { checkRateLimit, getRateLimitIdentifier, API_RATE_LIMIT } from '@/lib/rate-limiter';

export async function GET(request: Request) {
    try {
        // Rate limiting
        const identifier = getRateLimitIdentifier(request);
        const rateLimitResult = checkRateLimit(identifier, API_RATE_LIMIT);
        if (!rateLimitResult.allowed) {
            const retryAfter = Math.ceil((rateLimitResult.resetAt - Date.now()) / 1000);
            return NextResponse.json(
                { success: false, error: 'Too many requests', retryAfter: retryAfter },
                { status: 429, headers: { 'Retry-After': retryAfter.toString() } }
            );
        }

        // Fetch all approved books' uploaders
        const { data: books, error } = await supabaseAdmin
            .from('books')
            .select('uploadedBy')
            .eq('status', 'approved')
            .not('uploadedBy', 'is', null)
            .neq('uploadedBy', '');

        if (error) throw error;

        // Aggregate counts
        const counts: Record<string, number> = {};
        for (const book of books) {
            if (book.uploadedBy) {
                counts[book.uploadedBy] = (counts[book.uploadedBy] || 0) + 1;
            }
        }

        // Sort by count descending
        const sortedUploaders = Object.entries(counts)
            .sort((a, b) => b[1] - a[1]);

        // Get top 10
        const top10 = sortedUploaders.slice(0, 10);

        // Fetch user details for these top uploaders
        const topUserIds = top10.map(u => u[0]);
        
        const usersDict: Record<string, any> = {};
        if (topUserIds.length > 0) {
            const { data: users, error: userError } = await supabaseAdmin
                .from('users')
                .select('id, name, profilePicture')
                .in('id', topUserIds);
                
            if (userError) throw userError;
            
            for (const user of users) {
                usersDict[user.id] = user;
            }
        }

        // Format response
        const contributors = top10.map((item, index) => {
            const userId = item[0];
            const count = item[1];
            const user = usersDict[userId] || {};
            
            return {
                id: userId,
                name: user.name || 'Anonymous',
                profilePicture: user.profilePicture || null,
                books: count,
                rank: index + 1
            };
        });

        // Current user rank
        const { searchParams } = new URL(request.url);
        const userId = searchParams.get('userId');
        let currentUserRank = null;
        
        if (userId) {
            const userIndex = sortedUploaders.findIndex(u => u[0] === userId);
            if (userIndex !== -1) {
                currentUserRank = {
                    rank: userIndex + 1,
                    books: sortedUploaders[userIndex][1]
                };
            } else {
                currentUserRank = { rank: null, books: 0 };
            }
        }

        return NextResponse.json({
            success: true,
            data: contributors,
            userRank: currentUserRank
        });

    } catch (error: any) {
        console.error('[API Contributors] Error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
