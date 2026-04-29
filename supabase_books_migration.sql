-- Run this in Supabase Dashboard > SQL Editor
-- Adds missing columns to the books table for the approval workflow

ALTER TABLE books ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'approved';
ALTER TABLE books ADD COLUMN IF NOT EXISTS "fileUrl" TEXT DEFAULT '';
ALTER TABLE books ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';

-- Ensure all existing books are marked as approved
UPDATE books SET status = 'approved' WHERE status IS NULL;
