import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';

/**
 * Leaderboard API
 * 
 * GET /api/exp/leaderboard?appId=X&userId=Y — Per-app leaderboard
 * GET /api/exp/leaderboard?userId=Y — Global (all apps combined)
 */
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const appId = sanitizeParam(searchParams.get('appId'));
        const userId = sanitizeParam(searchParams.get('userId'));
        const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);

        if (appId) {
            // ── PER-APP LEADERBOARD ──
            // Round 1: Fetch top N leaderboard, current user's XP, and current user's basic data
            const [rowsRes, userExpRes, userDataRes] = await Promise.all([
                supabaseAdmin
                    .from('user_exp')
                    .select('userId, xp, totalWatchMinutes')
                    .eq('appId', appId)
                    .order('xp', { ascending: false })
                    .limit(limit),
                userId ? supabaseAdmin
                    .from('user_exp')
                    .select('xp')
                    .eq('userId', userId)
                    .eq('appId', appId)
                    .maybeSingle() : Promise.resolve({ data: null }),
                userId ? supabaseAdmin
                    .from('users')
                    .select('name, profilePicture')
                    .eq('id', userId)
                    .maybeSingle() : Promise.resolve({ data: null })
            ]);

            const rows = rowsRes.data || [];
            const userXp = userExpRes.data?.xp || 0;
            const userData = userDataRes.data;

            // Check if user is in the fetched top N
            const userInTopNIdx = userId ? rows.findIndex((r: any) => r.userId === userId) : -1;

            // Round 2: Fetch names for top N and (if needed) the rank count for current user
            const userIds = rows.map((r: any) => r.userId);
            const [usersRes, rankCountRes] = await Promise.all([
                userIds.length > 0
                    ? supabaseAdmin
                        .from('users')
                        .select('id, name, profilePicture')
                        .in('id', userIds)
                    : Promise.resolve({ data: [] }),
                (userId && userInTopNIdx === -1)
                    ? supabaseAdmin
                        .from('user_exp')
                        .select('id', { count: 'exact', head: true })
                        .eq('appId', appId)
                        .gt('xp', userXp)
                    : Promise.resolve({ count: 0 })
            ]);

            const users = usersRes.data || [];
            const rankCount = rankCountRes.count || 0;

            const userMap = new Map(users.map((u: any) => [u.id, u]));

            const leaderboard = rows.map((r: any, i: number) => {
                const user = userMap.get(r.userId) as any;
                return {
                    rank: i + 1,
                    userId: r.userId,
                    name: user?.name || 'Student',
                    profilePicture: user?.profilePicture || null,
                    xp: r.xp,
                    watchMinutes: r.totalWatchMinutes || 0,
                };
            });

            // Find current user's rank
            let userRank = null;
            if (userId) {
                if (userInTopNIdx >= 0) {
                    userRank = leaderboard[userInTopNIdx];
                } else {
                    userRank = {
                        rank: rankCount + 1,
                        userId,
                        name: userData?.name || 'Student',
                        profilePicture: userData?.profilePicture || null,
                        xp: userXp,
                    };
                }
            }

            return NextResponse.json({
                success: true,
                data: { leaderboard: leaderboard.slice(0, limit), userRank },
            });

        } else {
            // ── GLOBAL LEADERBOARD (all apps combined) ──
            // Round 1: Aggregate XP across all apps per user and fetch current user data in parallel
            const [allExpRes, userDataRes] = await Promise.all([
                supabaseAdmin
                    .from('user_exp')
                    .select('userId, xp'),
                userId ? supabaseAdmin
                    .from('users')
                    .select('name, profilePicture')
                    .eq('id', userId)
                    .maybeSingle() : Promise.resolve({ data: null })
            ]);

            const allExp = allExpRes.data || [];
            const userData = userDataRes.data;

            // Sum XP per user
            const xpMap = new Map<string, number>();
            for (const row of allExp) {
                xpMap.set(row.userId, (xpMap.get(row.userId) || 0) + row.xp);
            }

            // Sort by total XP
            const sorted = Array.from(xpMap.entries())
                .sort((a, b) => b[1] - a[1])
                .slice(0, limit);

            // Round 2: Fetch names for the top users
            const userIds = sorted.map(([uid]) => uid);
            const { data: users } = userIds.length > 0
                ? await supabaseAdmin
                    .from('users')
                    .select('id, name, profilePicture')
                    .in('id', userIds)
                : { data: [] };

            const userMap = new Map((users || []).map((u: any) => [u.id, u]));

            const leaderboard = sorted.map(([uid, xp], i) => {
                const user = userMap.get(uid) as any;
                return {
                    rank: i + 1,
                    userId: uid,
                    name: user?.name || 'Student',
                    profilePicture: user?.profilePicture || null,
                    xp,
                };
            });

            // Current user's global rank
            let userRank = null;
            if (userId) {
                const userTotalXp = xpMap.get(userId) || 0;
                const idx = leaderboard.findIndex((l: any) => l.userId === userId);
                if (idx >= 0) {
                    userRank = leaderboard[idx];
                } else {
                    // User not in top N — calculate their global rank from the full set
                    const rank = Array.from(xpMap.values()).filter((xp) => xp > userTotalXp).length + 1;

                    userRank = {
                        rank,
                        userId,
                        name: userData?.name || 'Student',
                        profilePicture: userData?.profilePicture || null,
                        xp: userTotalXp,
                    };
                }
            }

            return NextResponse.json({
                success: true,
                data: { leaderboard, userRank },
            });
        }
    });
}
