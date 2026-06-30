export const maxDuration = 10;
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';

/**
 * Streak API — Server-side study streak tracking
 * 
 * POST: Record a study session (idempotent per day)
 * GET:  Get user's streak data
 */

// POST — Record a study session
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const body = await request.json();
        const userId = sanitizeParam(body.userId);

        if (!userId) {
            return NextResponse.json(
                { success: false, error: 'userId required' },
                { status: 400 }
            );
        }

        // Use UTC date for consistency across timezones
        const todayUTC = new Date().toISOString().substring(0, 10);
        const yesterdayUTC = new Date(Date.now() - 86400000).toISOString().substring(0, 10);

        // Fetch existing streak record
        const { data: existing } = await supabaseAdmin
            .from('user_streaks')
            .select('*')
            .eq('userId', userId)
            .maybeSingle();

        let currentStreak = 0;
        let longestStreak = 0;
        let totalStudyDays = 0;
        let totalLecturesViewed = 0;
        let alreadyStudiedToday = false;

        if (existing) {
            const lastDate = existing.lastStudyDate; // 'YYYY-MM-DD' string
            currentStreak = existing.currentStreak || 0;
            longestStreak = existing.longestStreak || 0;
            totalStudyDays = existing.totalStudyDays || 0;
            totalLecturesViewed = (existing.totalLecturesViewed || 0) + 1;

            if (lastDate === todayUTC) {
                // Already studied today — just increment lectures, don't change streak
                alreadyStudiedToday = true;
                await supabaseAdmin
                    .from('user_streaks')
                    .update({
                        totalLecturesViewed,
                        updatedAt: new Date().toISOString(),
                    })
                    .eq('userId', userId);
            } else if (lastDate === yesterdayUTC) {
                // Consecutive day — increment streak
                currentStreak++;
                totalStudyDays++;
                longestStreak = Math.max(currentStreak, longestStreak);

                await supabaseAdmin
                    .from('user_streaks')
                    .update({
                        currentStreak,
                        longestStreak,
                        lastStudyDate: todayUTC,
                        totalStudyDays,
                        totalLecturesViewed,
                        updatedAt: new Date().toISOString(),
                    })
                    .eq('userId', userId);
            } else {
                // Streak broken — reset to 1
                currentStreak = 1;
                totalStudyDays++;
                longestStreak = Math.max(currentStreak, longestStreak);

                await supabaseAdmin
                    .from('user_streaks')
                    .update({
                        currentStreak,
                        longestStreak,
                        lastStudyDate: todayUTC,
                        totalStudyDays,
                        totalLecturesViewed,
                        updatedAt: new Date().toISOString(),
                    })
                    .eq('userId', userId);
            }
        } else {
            // First ever session — create record
            currentStreak = 1;
            longestStreak = 1;
            totalStudyDays = 1;
            totalLecturesViewed = 1;

            await supabaseAdmin
                .from('user_streaks')
                .insert({
                    userId,
                    currentStreak,
                    longestStreak,
                    lastStudyDate: todayUTC,
                    totalStudyDays,
                    totalLecturesViewed,
                });
        }

        return NextResponse.json({
            success: true,
            data: {
                currentStreak,
                longestStreak,
                totalStudyDays,
                totalLecturesViewed,
                studiedToday: true,
                alreadyStudiedToday,
            },
        });
    }, { requireVxToken: true });
}

// GET — Get user's streak data
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const userId = sanitizeParam(searchParams.get('userId'));

        if (!userId) {
            return NextResponse.json(
                { success: false, error: 'userId required' },
                { status: 400 }
            );
        }

        const { data: streak } = await supabaseAdmin
            .from('user_streaks')
            .select('*')
            .eq('userId', userId)
            .maybeSingle();

        if (!streak) {
            return NextResponse.json({
                success: true,
                data: {
                    currentStreak: 0,
                    longestStreak: 0,
                    totalStudyDays: 0,
                    totalLecturesViewed: 0,
                    lastStudyDate: null,
                    isStreakActive: false,
                    studiedToday: false,
                },
            });
        }

        // Check if streak is still active (studied today or yesterday)
        const todayUTC = new Date().toISOString().substring(0, 10);
        const yesterdayUTC = new Date(Date.now() - 86400000).toISOString().substring(0, 10);
        const lastDate = streak.lastStudyDate;
        
        const isStreakActive = lastDate === todayUTC || lastDate === yesterdayUTC;
        const studiedToday = lastDate === todayUTC;

        // If streak is broken, report 0 but don't mutate DB (will reset on next POST)
        const displayStreak = isStreakActive ? (streak.currentStreak || 0) : 0;

        return NextResponse.json({
            success: true,
            data: {
                currentStreak: displayStreak,
                longestStreak: streak.longestStreak || 0,
                totalStudyDays: streak.totalStudyDays || 0,
                totalLecturesViewed: streak.totalLecturesViewed || 0,
                lastStudyDate: streak.lastStudyDate,
                isStreakActive,
                studiedToday,
            },
        });
    }, { requireVxToken: true });
}
