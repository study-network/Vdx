-- Enable UUID extension first
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- API Gallery table
CREATE TABLE IF NOT EXISTS api_gallery (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  url text NOT NULL,
  tags text[] DEFAULT '{}',
  auth_type text DEFAULT 'none',
  auth_config jsonb DEFAULT '{}',
  is_encrypted boolean DEFAULT false,
  response_format text DEFAULT 'json',
  description text DEFAULT '',
  last_tested_at timestamptz,
  last_test_status text,
  last_test_latency_ms int,
  last_test_response jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE api_gallery ENABLE ROW LEVEL SECURITY;

-- Service role has full access
CREATE POLICY "Service role full access on api_gallery"
  ON api_gallery FOR ALL
  USING (true)
  WITH CHECK (true);

-- Index for tag filtering
CREATE INDEX IF NOT EXISTS idx_api_gallery_tags ON api_gallery USING GIN (tags);
