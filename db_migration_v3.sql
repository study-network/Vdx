-- ═════════════════════════════════════════════════════════════
-- VidyaX Schema Migration V3: Study Room Settings, Reactions, and Read Receipts
-- Run this in your Supabase SQL Editor to apply database upgrades!
-- ═════════════════════════════════════════════════════════════

-- 1. Add settings columns to study_groups table
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '';
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS max_members INT DEFAULT 20;
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS daily_msg_limit INT DEFAULT 1000;
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS show_chat_history BOOLEAN DEFAULT false;
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS enable_reactions BOOLEAN DEFAULT true;

-- 2. Add real-time reactions and seen receipt arrays to study_group_messages table
ALTER TABLE public.study_group_messages ADD COLUMN IF NOT EXISTS reactions JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.study_group_messages ADD COLUMN IF NOT EXISTS seen_by JSONB DEFAULT '[]'::jsonb;

-- 3. Create high-performance atomic function to mark group messages as seen/read by a user
CREATE OR REPLACE FUNCTION public.mark_messages_seen(p_group_id UUID, p_user_id TEXT)
RETURNS VOID AS $$
BEGIN
    UPDATE public.study_group_messages
    SET seen_by = COALESCE(seen_by, '[]'::jsonb) || jsonb_build_array(p_user_id)
    WHERE group_id = p_group_id
      AND user_id != p_user_id
      AND NOT (COALESCE(seen_by, '[]'::jsonb) @> jsonb_build_array(p_user_id));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
