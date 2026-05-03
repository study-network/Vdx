-- ============================================
-- Logic Module System — SQL Migration
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. Create logic_modules table
CREATE TABLE IF NOT EXISTS public.logic_modules (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    type TEXT NOT NULL DEFAULT 'direct',
    steps JSONB NOT NULL DEFAULT '[]',
    "contentSteps" JSONB DEFAULT '[]',
    "defaultConfig" JSONB DEFAULT '{}',
    "createdAt" TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Enable RLS with open policy (secured by API auth middleware)
ALTER TABLE public.logic_modules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all logic_modules" ON public.logic_modules;
CREATE POLICY "Allow all logic_modules" ON public.logic_modules
    FOR ALL USING (true) WITH CHECK (true);

-- 3. Add module reference to apps table
ALTER TABLE public.apps ADD COLUMN IF NOT EXISTS "logicModuleId" TEXT;

-- 4. Seed PW DRM module
INSERT INTO public.logic_modules (id, name, description, type, steps, "contentSteps", "defaultConfig") VALUES
(
    'pw-drm',
    'PW DRM Player',
    '3-step DRM flow: Video URL → KID extraction → OTP/Key for ClearKey DRM playback. Used for Physics Wallah and similar platforms.',
    'drm_clearkey',
    '[
        {
            "id": "fetchVideo",
            "name": "Fetch Video URL",
            "url": "https://apiserverpro.netlify.app/api/pw/video",
            "method": "GET",
            "params": ["batchId", "childId", "subjectId"],
            "responseKey": "data",
            "outputKeys": ["url", "signedUrl"],
            "isEncrypted": true,
            "description": "Fetches the MPD URL and signed CDN parameters for DRM-protected video"
        },
        {
            "id": "extractKid",
            "name": "Extract KID from MPD",
            "url": "https://apiserverpro.netlify.app/api/pw/kid",
            "method": "GET",
            "params": ["mpdUrl"],
            "responseKey": "data",
            "outputKeys": ["kid"],
            "isEncrypted": false,
            "description": "Parses the DASH MPD manifest to extract the DRM Key ID"
        },
        {
            "id": "fetchKey",
            "name": "Fetch DRM Key",
            "url": "https://apiserverpro.netlify.app/api/pw/otp",
            "method": "GET",
            "params": ["kid"],
            "responseKey": "data",
            "outputKeys": ["key"],
            "isEncrypted": false,
            "description": "Uses the KID to fetch the decryption key via OTP mechanism"
        }
    ]'::jsonb,
    '[
        {
            "id": "fetchAttachments",
            "name": "Fetch Notes & DPP",
            "url": "https://apiserverpro.netlify.app/api/pw/attachments-url",
            "method": "GET",
            "params": ["batchId", "subjectId", "contentType"],
            "responseKey": "data",
            "outputKeys": ["attachments"],
            "isEncrypted": true,
            "description": "Fetches PDF notes and DPP attachments for a subject"
        }
    ]'::jsonb,
    '{"upstreamBaseUrl": "https://apiserverpro.netlify.app/api"}'::jsonb
),
(
    'direct',
    'Direct Video Player',
    'Simple direct video URL playback without DRM. Supports MP4, HLS, and other standard formats.',
    'direct',
    '[
        {
            "id": "fetchVideo",
            "name": "Fetch Video URL",
            "url": "",
            "method": "GET",
            "params": ["videoId"],
            "responseKey": "data",
            "outputKeys": ["url"],
            "isEncrypted": false,
            "description": "Fetches a direct video stream URL"
        }
    ]'::jsonb,
    '[]'::jsonb,
    '{}'::jsonb
)
ON CONFLICT (id) DO NOTHING;
