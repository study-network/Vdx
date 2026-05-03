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
            const { data: rows } = await supabaseAdmin
                .from('user_exp')
                .select('userId, xp, totalWatchMinutes')
                .eq('appId', appId)
                .order('xp', { ascending: false })
                .limit(limit);

            // Fetch user names
            const userIds = (rows || []).map((r: any) => r.userId);
            const { data: users } = userIds.length > 0
                ? await supabaseAdmin
                    .from('users')
                    .select('id, name, profilePicture')
                    .in('id', userIds)
                : { data: [] };

            const userMap = new Map((users || []).map((u: any) => [u.id, u]));

            const leaderboard = (rows || []).map((r: any, i: number) => {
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
                const idx = leaderboard.findIndex((l: any) => l.userId === userId);
                if (idx >= 0) {
                    userRank = leaderboard[idx];
                } else {
                    // User not in top N, fetch their rank
                    const { data: userExp } = await supabaseAdmin
                        .from('user_exp')
                        .select('xp')
                        .eq('userId', userId)
                        .eq('appId', appId)
                        .maybeSingle();

                    if (userExp) {
                        const { count } = await supabaseAdmin
                            .from('user_exp')
                            .select('id', { count: 'exact', head: true })
                            .eq('appId', appId)
                            .gt('xp', userExp.xp);

                        const { data: userData } = await supabaseAdmin
                            .from('users')
                            .select('name, profilePicture')
                            .eq('id', userId)
                            .maybeSingle();

                        userRank = {
                            rank: (count || 0) + 1,
                            userId,
                            name: userData?.name || 'Student',
                            profilePicture: userData?.profilePicture || null,
                            xp: userExp.xp,
                        };
                    }
                }
            }

            return NextResponse.json({
                success: true,
                data: { leaderboard: leaderboard.slice(0, limit), userRank },
            });

        } else {
            // ── GLOBAL LEADERBOARD (all apps combined) ──
            // Aggregate XP across all apps per user
            const { data: allExp } = await supabaseAdmin
                .from('user_exp')
                .select('userId, xp');

            // Sum XP per user
            const xpMap = new Map<string, number>();
            for (const row of (allExp || [])) {
                xpMap.set(row.userId, (xpMap.get(row.userId) || 0) + row.xp);
            }

            // Sort by total XP
            const sorted = Array.from(xpMap.entries())
                .sort((a, b) => b[1] - a[1])
                .slice(0, limit);

            // Fetch names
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
                } else if (userTotalXp > 0) {
                    const rank = sorted.filter(([, xp]) => xp > userTotalXp).length + 1;
                    const { data: userData } = await supabaseAdmin
                        .from('users')
                        .select('name, profilePicture')
                        .eq('id', userId)
                        .maybeSingle();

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
