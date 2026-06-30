-- ═════════════════════════════════════════════════════════════
-- VidyaX Schema Migration: User Device Analytics & Secure VX Token Auth
-- Run this in your Supabase SQL Editor to upgrade the users table!
-- ═════════════════════════════════════════════════════════════

-- 1. Add vx_token, device_info, and status columns to the users table
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS vx_token TEXT UNIQUE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS device_info JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active';

-- 2. Retrofit existing users by generating a secure, random token for them
UPDATE public.users 
SET vx_token = 'vx_tok_' || md5(random()::text || clock_timestamp()::text)
WHERE vx_token IS NULL;

-- 3. Create index for fast token lookups
CREATE INDEX IF NOT EXISTS users_vx_token_idx ON public.users(vx_token);
