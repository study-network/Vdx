-- Fix RLS policies for Firebase Auth compatibility
-- Firebase UIDs ≠ Supabase auth.uid(), so we need permissive policies
-- Security is enforced at application level via Firebase Auth token validation

-- ═══════════════════════════════════════════════
-- Option A: Disable RLS entirely (simplest fix)
-- ═══════════════════════════════════════════════

-- study_group_messages
ALTER TABLE public.study_group_messages DISABLE ROW LEVEL SECURITY;

-- study_groups
ALTER TABLE public.study_groups DISABLE ROW LEVEL SECURITY;

-- study_group_members
ALTER TABLE public.study_group_members DISABLE ROW LEVEL SECURITY;

-- study_group_censorship
ALTER TABLE public.study_group_censorship DISABLE ROW LEVEL SECURITY;

-- direct_messages (also uses Firebase UIDs)
ALTER TABLE public.direct_messages DISABLE ROW LEVEL SECURITY;
