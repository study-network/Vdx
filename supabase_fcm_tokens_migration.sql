-- Run this in Supabase Dashboard > SQL Editor
-- Creates the fcm_tokens table for storing device push tokens

CREATE TABLE IF NOT EXISTS fcm_tokens (
    id SERIAL PRIMARY KEY,
    "userId" TEXT NOT NULL DEFAULT 'anonymous',
    token TEXT NOT NULL UNIQUE,
    platform TEXT DEFAULT 'android',
    "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast lookup by userId
CREATE INDEX IF NOT EXISTS idx_fcm_tokens_user ON fcm_tokens ("userId");
