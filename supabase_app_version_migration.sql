-- Run this in Supabase Dashboard > SQL Editor
-- Creates the app_version table for version control

CREATE TABLE IF NOT EXISTS app_version (
    id SERIAL PRIMARY KEY,
    app TEXT UNIQUE NOT NULL DEFAULT 'vidyax',
    "latestVersion" TEXT NOT NULL DEFAULT '1.0.0',
    "forceUpdate" BOOLEAN NOT NULL DEFAULT false,
    "downloadUrl" TEXT DEFAULT '',
    features JSONB DEFAULT '[]'::jsonb,
    message TEXT DEFAULT '',
    "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default row
INSERT INTO app_version (app, "latestVersion", "forceUpdate", "downloadUrl", features, message)
VALUES ('vidyax', '1.0.0', false, '', '[]'::jsonb, '')
ON CONFLICT (app) DO NOTHING;
