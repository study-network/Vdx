import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';

/**
 * Daily Check-in & Onboarding XP Reward API
 * 
 * POST: Claim daily app open/check-in XP
 */
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const body = await request.json();
        const userId = sanitizeParam(body.userId);
        const appId = sanitizeParam(body.appId);

        if (!userId || !appId) {
            return NextResponse.json(
                { success: false, error: 'userId and appId required' },
                { status: 400 }
            );
        }

        // 1. Establish the unique check-in ID for today (UTC)
        const todayUTC = new Date().toISOString().substring(0, 10);
        const checkinVideoId = `checkin:${todayUTC}`;

        // 2. Try to log the check-in to video_watch_log.
        // Due to the UNIQUE("userId", "appId", "videoId") constraint,
        // duplicate attempts for today will fail.
        const { error: insertLogErr } = await supabaseAdmin
            .from('video_watch_log')
            .insert({
                userId,
                appId,
                videoId: checkinVideoId,
                watchedMinutes: 0,
                xpAwarded: 0, // Will be set after calculation
                bonusAwarded: 0,
            });

        if (insertLogErr) {
            // Check if it's a unique constraint error (code 23505 in PostgreSQL)
            if (insertLogErr.code === '23505') {
                return NextResponse.json({
                    success: true,
                    data: {
                        alreadyClaimed: true,
                        isNewUser: false,
                        baseXp: 0,
                        bonusXp: 0,
                        xpAwarded: 0,
                    }
                });
            }
            // Other DB error
            throw insertLogErr;
        }

        // 3. Determine if the user is a New User (within first 7 days)
        const { data: user } = await supabaseAdmin
            .from('users')
            .select('createdAt')
            .eq('id', userId)
            .maybeSingle();

        let isNewUser = false;
        let dayOfLifetime = 1;

        if (user && user.createdAt) {
            const createdTime = new Date(user.createdAt).getTime();
            const nowTime = Date.now();
            const diffMs = nowTime - createdTime;
            const diffDays = diffMs / (1000 * 60 * 60 * 24);
            
            if (diffDays >= 0 && diffDays < 7) {
                isNewUser = true;
                dayOfLifetime = Math.floor(diffDays) + 1;
            }
        }

        // 4. Calculate rewards
        const baseXp = 25; // Standard daily reward for everyone
        const bonusXp = isNewUser ? 50 : 0; // Extra 50 XP for new users
        const totalXp = baseXp + bonusXp;

        // 5. Update the check-in log with actual awarded XP
        await supabaseAdmin
            .from('video_watch_log')
            .update({
                xpAwarded: baseXp,
                bonusAwarded: bonusXp,
                completedAt: new Date().toISOString(),
            })
            .eq('userId', userId)
            .eq('appId', appId)
            .eq('videoId', checkinVideoId);

        // 6. Credit the user's aggregate XP balance in user_exp
        const { data: userExp } = await supabaseAdmin
            .from('user_exp')
            .select('id, xp')
            .eq('userId', userId)
            .eq('appId', appId)
            .maybeSingle();

        let updatedTotalXp = totalXp;
        if (userExp) {
            updatedTotalXp = (userExp.xp || 0) + totalXp;
            await supabaseAdmin
                .from('user_exp')
                .update({
                    xp: updatedTotalXp,
                    lastUpdated: new Date().toISOString(),
                })
                .eq('id', userExp.id);
        } else {
            await supabaseAdmin
                .from('user_exp')
                .insert({
                    userId,
                    appId,
                    xp: totalXp,
                    totalWatchMinutes: 0,
                });
        }

        return NextResponse.json({
            success: true,
            data: {
                alreadyClaimed: false,
                isNewUser,
                dayOfLifetime: isNewUser ? dayOfLifetime : null,
                baseXp,
                bonusXp,
                xpAwarded: totalXp,
                totalXp: updatedTotalXp,
            }
        });
    }, { requireVxToken: true });
}
