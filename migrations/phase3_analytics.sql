-- =============================================
-- VidyaX Phase 3: Analytics, Devices & Crash Reports
-- Run this in Supabase SQL Editor
-- =============================================

-- 1. Devices table — tracks real app installs
CREATE TABLE IF NOT EXISTS devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    device_id TEXT NOT NULL UNIQUE,
    device_name TEXT DEFAULT '',
    device_model TEXT DEFAULT '',
    os_version TEXT DEFAULT '',
    platform TEXT DEFAULT 'android',
    app_version TEXT DEFAULT '',
    first_seen_at TIMESTAMPTZ DEFAULT now(),
    last_seen_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_devices_user ON devices(user_id);
CREATE INDEX IF NOT EXISTS idx_devices_device ON devices(device_id);

-- 2. Analytics events — screen views, actions, sessions
CREATE TABLE IF NOT EXISTS analytics_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT,
    device_id TEXT,
    event_type TEXT NOT NULL DEFAULT 'screen_view',
    screen_name TEXT,
    action TEXT,
    metadata JSONB DEFAULT '{}',
    app_version TEXT DEFAULT '',
    session_id TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_events_type ON analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_events_screen ON analytics_events(screen_name);
CREATE INDEX IF NOT EXISTS idx_events_created ON analytics_events(created_at);
CREATE INDEX IF NOT EXISTS idx_events_user ON analytics_events(user_id);

-- 3. Crash reports — full crash logs
CREATE TABLE IF NOT EXISTS crash_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT,
    device_id TEXT,
    device_name TEXT DEFAULT '',
    device_model TEXT DEFAULT '',
    os_version TEXT DEFAULT '',
    app_version TEXT DEFAULT '',
    error_message TEXT NOT NULL,
    stack_trace TEXT DEFAULT '',
    screen_name TEXT DEFAULT '',
    is_fatal BOOLEAN DEFAULT false,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_crash_device ON crash_reports(device_id);
CREATE INDEX IF NOT EXISTS idx_crash_created ON crash_reports(created_at);
CREATE INDEX IF NOT EXISTS idx_crash_fatal ON crash_reports(is_fatal);
