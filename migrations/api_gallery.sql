-- API Gallery table — store and manage external APIs with auth, tags, and cached responses
CREATE TABLE IF NOT EXISTS api_gallery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  tags TEXT[] DEFAULT '{}',
  auth_type TEXT DEFAULT 'none' CHECK (auth_type IN ('none', 'api_key', 'bearer', 'jwt', 'custom_header')),
  auth_config JSONB DEFAULT '{}',
  is_encrypted BOOLEAN DEFAULT false,
  response_format TEXT DEFAULT 'json',
  description TEXT DEFAULT '',
  last_tested_at TIMESTAMPTZ,
  last_test_status TEXT,
  last_test_latency_ms INT,
  last_test_response JSONB,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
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
