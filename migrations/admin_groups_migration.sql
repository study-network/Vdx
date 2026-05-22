-- Admin study group management schema and security policies migration
-- Safe migration executing structural enhancements, schema expansions, and RLS lockdown.

-- 1. Upgrade study_group_members to include banned/suspended columns
ALTER TABLE public.study_group_members ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT false NOT NULL;
ALTER TABLE public.study_group_members ADD COLUMN IF NOT EXISTS suspended_until TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE public.study_group_members ADD COLUMN IF NOT EXISTS role VARCHAR(20) DEFAULT 'member' NOT NULL;

-- 2. Create study_group_censorship table for exception words
CREATE TABLE IF NOT EXISTS public.study_group_censorship (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    word VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Set the default max_members capacity of study_groups to 90
ALTER TABLE public.study_groups ALTER COLUMN max_members SET DEFAULT 90;
UPDATE public.study_groups SET max_members = 90 WHERE max_members IS NULL OR max_members < 90;

-- 4. Enable Row Level Security (RLS) across all study group tables
ALTER TABLE public.study_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_group_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_group_censorship ENABLE ROW LEVEL SECURITY;

-- 5. Establish RLS Policies
-- 5a. Policies for study_groups
DROP POLICY IF EXISTS select_study_groups ON public.study_groups;
CREATE POLICY select_study_groups ON public.study_groups
    FOR SELECT
    TO authenticated
    USING (
        is_private = false
        OR EXISTS (
            SELECT 1 FROM public.study_group_members
            WHERE study_group_members.group_id = id
              AND study_group_members.user_id = auth.uid()::text
        )
        OR created_by = auth.uid()::text
    );

-- 5b. Policies for study_group_members
DROP POLICY IF EXISTS select_members ON public.study_group_members;
CREATE POLICY select_members ON public.study_group_members
    FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS insert_members ON public.study_group_members;
CREATE POLICY insert_members ON public.study_group_members
    FOR INSERT
    TO authenticated
    WITH CHECK (
        user_id = auth.uid()::text
        AND (
            SELECT count(*) FROM public.study_group_members
            WHERE study_group_members.group_id = group_id
        ) < 90
    );

-- 5c. Policies for study_group_messages
DROP POLICY IF EXISTS select_messages ON public.study_group_messages;
CREATE POLICY select_messages ON public.study_group_messages
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.study_group_members
            WHERE study_group_members.group_id = study_group_messages.group_id
              AND study_group_members.user_id = auth.uid()::text
        )
        OR EXISTS (
            SELECT 1 FROM public.study_groups
            WHERE study_groups.id = study_group_messages.group_id
              AND study_groups.created_by = auth.uid()::text
        )
    );

DROP POLICY IF EXISTS insert_messages ON public.study_group_messages;
CREATE POLICY insert_messages ON public.study_group_messages
    FOR INSERT
    TO authenticated
    WITH CHECK (
        user_id = auth.uid()::text
        AND (
            EXISTS (
                SELECT 1 FROM public.study_group_members
                WHERE study_group_members.group_id = study_group_messages.group_id
                  AND study_group_members.user_id = auth.uid()::text
                  AND study_group_members.is_banned = false
                  AND (study_group_members.suspended_until IS NULL OR study_group_members.suspended_until < now())
            )
            OR EXISTS (
                SELECT 1 FROM public.study_groups
                WHERE study_groups.id = study_group_messages.group_id
                  AND study_groups.created_by = auth.uid()::text
            )
        )
    );

DROP POLICY IF EXISTS delete_messages ON public.study_group_messages;
CREATE POLICY delete_messages ON public.study_group_messages
    FOR DELETE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.study_groups
            WHERE study_groups.id = study_group_messages.group_id
              AND study_groups.created_by = auth.uid()::text
        )
    );

-- 5d. Policies for study_group_censorship (Exception words)
DROP POLICY IF EXISTS select_censorship ON public.study_group_censorship;
CREATE POLICY select_censorship ON public.study_group_censorship
    FOR SELECT
    TO authenticated
    USING (true);
