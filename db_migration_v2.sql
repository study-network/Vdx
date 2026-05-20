-- ═════════════════════════════════════════════════════════════
-- VidyaX Schema Migration: Friendships, Direct Messages, and Study Groups
-- Run this in your Supabase SQL Editor to initialize the database tables!
-- ═════════════════════════════════════════════════════════════

-- 1. Friend Requests / Connections (Using TEXT for user IDs to match Firebase Auth UIDs)
CREATE TABLE IF NOT EXISTS public.friendships (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sender_id TEXT NOT NULL,
    receiver_id TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' NOT NULL, -- 'pending' | 'accepted' | 'declined'
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT unique_friendship_request UNIQUE(sender_id, receiver_id)
);

-- 2. Direct Messages (Realtime enabled, TEXT for sender/receiver)
CREATE TABLE IF NOT EXISTS public.direct_messages (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sender_id TEXT NOT NULL,
    receiver_id TEXT NOT NULL,
    message_text TEXT NOT NULL,
    is_read BOOLEAN DEFAULT false NOT NULL,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Study Groups (Updated with Private/Public state)
CREATE TABLE IF NOT EXISTS public.study_groups (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    description VARCHAR(200),
    exam_category VARCHAR(50) NOT NULL,
    invite_code VARCHAR(10) UNIQUE NOT NULL,
    created_by TEXT NOT NULL,
    weekly_xp_goal INT DEFAULT 5000,
    is_private BOOLEAN DEFAULT false NOT NULL, -- Public vs Private selector
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Ensure new columns are added if study_groups table already exists under an older schema
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS exam_category VARCHAR(50) DEFAULT 'General' NOT NULL;
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS weekly_xp_goal INT DEFAULT 5000;
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS is_private BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS invite_code VARCHAR(10) UNIQUE;


-- 4. Group Membership Join Table
CREATE TABLE IF NOT EXISTS public.study_group_members (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    group_id UUID REFERENCES public.study_groups(id) ON DELETE CASCADE NOT NULL,
    user_id TEXT NOT NULL,
    joined_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT unique_member UNIQUE(group_id, user_id)
);

-- 5. Live Group Chat Messages
CREATE TABLE IF NOT EXISTS public.study_group_messages (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    group_id UUID REFERENCES public.study_groups(id) ON DELETE CASCADE NOT NULL,
    user_id TEXT NOT NULL,
    sender_name VARCHAR(100) NOT NULL,
    message_text TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Supabase Realtime replication on public tables (Idempotent block)
DO $$
BEGIN
    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;
    EXCEPTION
        WHEN OTHERS THEN
            NULL; -- Ignore if already added or publication doesn't exist
    END;

    BEGIN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.study_group_messages;
    EXCEPTION
        WHEN OTHERS THEN
            NULL; -- Ignore if already added or publication doesn't exist
    END;
END;
$$;

-- Disable Row Level Security (RLS) on all Phase 3 tables so the client can query them directly
ALTER TABLE public.friendships DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_groups DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_group_members DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_group_messages DISABLE ROW LEVEL SECURITY;
