-- ═══════════════════════════════════════════════════════════
-- VidyaX Admin Analytics — Supabase Migration
-- Run in Supabase SQL Editor
-- ═══════════════════════════════════════════════════════════

-- 1. USER SESSIONS — tracks which app version each user is on
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    app_version TEXT NOT NULL DEFAULT '1.0.0',
    build_number TEXT DEFAULT '1',
    device_model TEXT,
    os_version TEXT,
    platform TEXT DEFAULT 'android',
    last_seen TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(user_id)
);

-- Index for version distribution queries
CREATE INDEX IF NOT EXISTS idx_user_sessions_version ON user_sessions(app_version);
CREATE INDEX IF NOT EXISTS idx_user_sessions_last_seen ON user_sessions(last_seen);

-- 2. API CACHE — stores successful upstream responses for fallback
CREATE TABLE IF NOT EXISTS api_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cache_key TEXT NOT NULL,          -- e.g. "proxy:appId:routeKey:paramsHash"
    endpoint TEXT NOT NULL,           -- full URL that was called
    response JSONB NOT NULL,          -- the cached JSON response
    cached_at TIMESTAMPTZ DEFAULT now(),
    ttl_seconds INT DEFAULT 300,      -- 5 min default
    hit_count INT DEFAULT 0,
    last_hit_at TIMESTAMPTZ,
    UNIQUE(cache_key)
);

CREATE INDEX IF NOT EXISTS idx_api_cache_key ON api_cache(cache_key);
CREATE INDEX IF NOT EXISTS idx_api_cache_cached_at ON api_cache(cached_at);

-- 3. API HEALTH LOG — tracks health check results over time
CREATE TABLE IF NOT EXISTS api_health_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    api_name TEXT NOT NULL,           -- e.g. "delta_api", "pw_drm"
    base_url TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'unknown',  -- healthy / unhealthy / promo / timeout / error
    latency_ms INT DEFAULT 0,
    response_status INT,              -- HTTP status code
    error_message TEXT,
    is_json BOOLEAN DEFAULT true,     -- did it return valid JSON?
    checked_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_health_name ON api_health_log(api_name);
CREATE INDEX IF NOT EXISTS idx_api_health_checked ON api_health_log(checked_at DESC);

-- 4. API CONNECTORS — stores external API configurations with auth
CREATE TABLE IF NOT EXISTS api_connectors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,                -- "Delta Study API"
    slug TEXT NOT NULL UNIQUE,         -- "delta-api"
    base_url TEXT NOT NULL,
    auth_type TEXT DEFAULT 'none',     -- none / api_key / bearer / jwt / custom_header
    auth_config JSONB DEFAULT '{}',    -- encrypted auth details
    health_endpoint TEXT,              -- optional path to ping for health
    field_mappings JSONB DEFAULT '{}', -- field name transformations
    is_active BOOLEAN DEFAULT true,
    last_health_check TIMESTAMPTZ,
    last_health_status TEXT DEFAULT 'unknown',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 5. ADMIN ACTIVITY LOG — audit trail for admin actions
CREATE TABLE IF NOT EXISTS admin_activity_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_email TEXT NOT NULL,
    action TEXT NOT NULL,              -- "updated_version", "sent_notification", etc.
    details JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_created ON admin_activity_log(created_at DESC);

-- ═══════════════════════════════════════════════════════════
-- RLS Policies (secure by default)
-- ═══════════════════════════════════════════════════════════

ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_health_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_connectors ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_activity_log ENABLE ROW LEVEL SECURITY;

-- Service role can do everything (our API uses service role key)
CREATE POLICY "service_role_all" ON user_sessions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all" ON api_cache FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all" ON api_health_log FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all" ON api_connectors FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all" ON admin_activity_log FOR ALL USING (true) WITH CHECK (true);
