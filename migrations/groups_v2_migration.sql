-- ============================================================
-- Study Group Chat v2 Migration
-- Adds: chat schedule, self-destruct, poll support, pin messages
-- ============================================================

-- 1. Add chat schedule columns to study_groups
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS chat_start_time TIME DEFAULT NULL;
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS chat_end_time TIME DEFAULT NULL;

-- 2. Add self-destruct mode columns
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS self_destruct_enabled BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS self_destruct_hours INTEGER DEFAULT 24;

-- 3. Add message_type and poll_data to support polls
ALTER TABLE public.study_group_messages ADD COLUMN IF NOT EXISTS message_type VARCHAR(20) DEFAULT 'text' NOT NULL;
ALTER TABLE public.study_group_messages ADD COLUMN IF NOT EXISTS poll_data JSONB DEFAULT NULL;

-- 4. Add pinning support to messages
ALTER TABLE public.study_group_messages ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT false NOT NULL;

-- 5. Ensure avatar_url column exists on study_groups
ALTER TABLE public.study_groups ADD COLUMN IF NOT EXISTS avatar_url TEXT DEFAULT '';

-- 6. Create a function to auto-cleanup self-destructive messages
-- This can be called via a Supabase cron job or edge function
CREATE OR REPLACE FUNCTION public.cleanup_self_destruct_messages()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM public.study_group_messages msg
    USING public.study_groups grp
    WHERE msg.group_id = grp.id
      AND grp.self_destruct_enabled = true
      AND msg.created_at < (now() - (grp.self_destruct_hours || ' hours')::interval);
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$;
