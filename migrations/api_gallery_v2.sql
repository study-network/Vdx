-- Add new columns for advanced API gallery features
ALTER TABLE api_gallery ADD COLUMN IF NOT EXISTS method text DEFAULT 'GET';
ALTER TABLE api_gallery ADD COLUMN IF NOT EXISTS headers jsonb DEFAULT '{}';
ALTER TABLE api_gallery ADD COLUMN IF NOT EXISTS request_body jsonb;
