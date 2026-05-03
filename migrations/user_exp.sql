-- ============================================
-- EXP System — SQL Migration
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. User EXP table — per-app XP tracking
CREATE TABLE IF NOT EXISTS public.user_exp (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "appId" TEXT NOT NULL,
    xp INTEGER NOT NULL DEFAULT 0,
    "totalWatchMinutes" INTEGER DEFAULT 0,
    "lastUpdated" TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE("userId", "appId")
);

-- Indexes for leaderboard queries
CREATE INDEX IF NOT EXISTS idx_user_exp_app ON public.user_exp("appId", xp DESC);
CREATE INDEX IF NOT EXISTS idx_user_exp_user ON public.user_exp("userId");
CREATE INDEX IF NOT EXISTS idx_user_exp_global ON public.user_exp(xp DESC);

-- 2. Video watch log — prevents duplicate XP per video
CREATE TABLE IF NOT EXISTS public.video_watch_log (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "appId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "watchedMinutes" INTEGER DEFAULT 0,
    "xpAwarded" INTEGER DEFAULT 0,
    "bonusAwarded" INTEGER DEFAULT 0,
    "completedAt" TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE("userId", "appId", "videoId")
);

CREATE INDEX IF NOT EXISTS idx_video_watch_user ON public.video_watch_log("userId", "appId");

-- 3. RLS
ALTER TABLE public.user_exp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_watch_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_exp_policy" ON public.user_exp;
CREATE POLICY "user_exp_policy" ON public.user_exp FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "video_watch_policy" ON public.video_watch_log;
CREATE POLICY "video_watch_policy" ON public.video_watch_log FOR ALL USING (true) WITH CHECK (true);
