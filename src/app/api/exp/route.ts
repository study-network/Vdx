import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';

/**
 * EXP System API
 * 
 * POST: Award XP to a user for an app
 * GET:  Get user's XP breakdown (all apps or specific app)
 */

// POST — Award XP
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const body = await request.json();
        const userId = sanitizeParam(body.userId);
        const appId = sanitizeParam(body.appId);
        const videoId = sanitizeParam(body.videoId);
        const xp = parseInt(body.xp) || 0;
        const watchMinutes = parseInt(body.watchMinutes) || 0;
        const bonusXp = parseInt(body.bonusXp) || 0;

        if (!userId || !appId || !videoId) {
            return NextResponse.json({ success: false, error: 'userId, appId, videoId required' }, { status: 400 });
        }
        if (xp <= 0 && bonusXp <= 0) {
            return NextResponse.json({ success: false, error: 'xp must be > 0' }, { status: 400 });
        }

        // 1. Check/update video watch log (prevents duplicate XP)
        const { data: existing } = await supabaseAdmin
            .from('video_watch_log')
            .select('id, xpAwarded, bonusAwarded, watchedMinutes')
            .eq('userId', userId)
            .eq('appId', appId)
            .eq('videoId', videoId)
            .maybeSingle();

        let actualXp = 0;
        const actualBonus = 0;

        if (existing) {
            // Calculate only the NEW XP (delta from what was already awarded)
            const newXp = Math.max(0, xp - (existing.xpAwarded || 0));
            const newBonus = Math.max(0, bonusXp - (existing.bonusAwarded || 0));
            actualXp = newXp + newBonus;

            if (actualXp > 0) {
                await supabaseAdmin
                    .from('video_watch_log')
                    .update({
                        xpAwarded: xp,
                        bonusAwarded: bonusXp,
                        watchedMinutes: watchMinutes,
                        completedAt: new Date().toISOString(),
                    })
                    .eq('id', existing.id);
            }
        } else {
            // First time watching this video
            actualXp = xp + bonusXp;
            await supabaseAdmin
                .from('video_watch_log')
                .insert({
                    userId, appId, videoId,
                    xpAwarded: xp,
                    bonusAwarded: bonusXp,
                    watchedMinutes: watchMinutes,
                });
        }

        // 2. Update user_exp aggregate (only if new XP to award)
        if (actualXp > 0) {
            const { data: userExp } = await supabaseAdmin
                .from('user_exp')
                .select('id, xp, totalWatchMinutes')
                .eq('userId', userId)
                .eq('appId', appId)
                .maybeSingle();

            if (userExp) {
                await supabaseAdmin
                    .from('user_exp')
                    .update({
                        xp: (userExp.xp || 0) + actualXp,
                        totalWatchMinutes: watchMinutes,
                        lastUpdated: new Date().toISOString(),
                    })
                    .eq('id', userExp.id);
            } else {
                await supabaseAdmin
                    .from('user_exp')
                    .insert({
                        userId, appId,
                        xp: actualXp,
                        totalWatchMinutes: watchMinutes,
                    });
            }
        }

        return NextResponse.json({
            success: true,
            data: { xpAwarded: actualXp, totalForVideo: xp + bonusXp },
        });
    });
}

// GET — Get user's XP data
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const userId = sanitizeParam(searchParams.get('userId'));

        if (!userId) {
            return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 });
        }

        // Get per-app breakdown
        const { data: perApp } = await supabaseAdmin
            .from('user_exp')
            .select('appId, xp, totalWatchMinutes, lastUpdated')
            .eq('userId', userId)
            .order('xp', { ascending: false });

        const totalXp = (perApp || []).reduce((sum: number, r: any) => sum + (r.xp || 0), 0);

        return NextResponse.json({
            success: true,
            data: {
                totalXp,
                perApp: perApp || [],
            },
        });
    });
}
