-- Run this in Supabase Dashboard > SQL Editor
-- Creates the maintenance table for section-level maintenance mode

CREATE TABLE IF NOT EXISTS maintenance (
    id SERIAL PRIMARY KEY,
    section TEXT UNIQUE NOT NULL DEFAULT 'books',
    enabled BOOLEAN NOT NULL DEFAULT false,
    message TEXT DEFAULT '',
    "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default row for books (disabled)
INSERT INTO maintenance (section, enabled, message)
VALUES ('books', false, '')
ON CONFLICT (section) DO NOTHING;
