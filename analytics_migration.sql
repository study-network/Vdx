CREATE TABLE IF NOT EXISTS api_request_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    method TEXT NOT NULL,
    path TEXT NOT NULL,
    status_code INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    ip_address TEXT,
    country TEXT,
    city TEXT,
    user_agent TEXT,
    referer TEXT,
    api_key_id TEXT,
    user_id TEXT,
    request_size_bytes INTEGER,
    response_size_bytes INTEGER,
    error_message TEXT
);

CREATE INDEX IF NOT EXISTS idx_api_request_logs_timestamp ON api_request_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_api_request_logs_path ON api_request_logs(path);
CREATE INDEX IF NOT EXISTS idx_api_request_logs_status_code ON api_request_logs(status_code);

CREATE TABLE IF NOT EXISTS rate_limit_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ip_address TEXT,
    user_id TEXT,
    endpoint TEXT,
    window_count INTEGER,
    limit_value INTEGER,
    window_seconds INTEGER
);

CREATE TABLE IF NOT EXISTS ip_blocklist (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip TEXT UNIQUE NOT NULL,
    banned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    banned_by TEXT,
    reason TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS rate_limit_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_pattern TEXT UNIQUE NOT NULL,
    limit_value INTEGER NOT NULL,
    window_seconds INTEGER NOT NULL,
    limit_type TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by TEXT
);

CREATE TABLE IF NOT EXISTS rate_limit_counters (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 1,
    window_start TIMESTAMPTZ NOT NULL
);

-- Seed initial rate limit config
INSERT INTO rate_limit_config (route_pattern, limit_value, window_seconds, limit_type)
VALUES
    ('global', 1000, 900, 'ip'),
    ('authenticated', 5000, 900, 'user'),
    ('burst', 60, 10, 'ip'),
    ('/api/auth/*', 10, 60, 'ip'),
    ('/api/admin/*', 200, 60, 'ip')
ON CONFLICT (route_pattern) DO NOTHING;
