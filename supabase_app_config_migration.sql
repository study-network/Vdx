-- Migration: Create app_config table for dynamic settings
-- Run this in Supabase Dashboard → SQL Editor

CREATE TABLE IF NOT EXISTS public.app_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;

-- Allow all access (admin-only table, accessed via service role key)
CREATE POLICY "Allow all access" ON public.app_config
    FOR ALL USING (true) WITH CHECK (true);

-- Insert default values
INSERT INTO public.app_config (key, value) VALUES
    ('upstreamApiUrl', 'https://apiserverpro.netlify.app/api'),
    ('maintenanceMode', 'false'),
    ('twoFactor', 'false')
ON CONFLICT (key) DO NOTHING;
