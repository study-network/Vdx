-- ============================================================
-- DM Security Enhancement Migration
-- Tightens RLS on direct_messages table
-- ============================================================

-- Enable RLS on direct_messages if not already
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;

-- Only sender and receiver can read their DMs
DROP POLICY IF EXISTS select_dms ON public.direct_messages;
CREATE POLICY select_dms ON public.direct_messages
    FOR SELECT
    TO authenticated
    USING (
        sender_id = auth.uid()::text 
        OR receiver_id = auth.uid()::text
    );

-- Only the actual sender can insert messages (prevent spoofing)
DROP POLICY IF EXISTS insert_dms ON public.direct_messages;
CREATE POLICY insert_dms ON public.direct_messages
    FOR INSERT
    TO authenticated
    WITH CHECK (sender_id = auth.uid()::text);

-- Only sender can delete their own messages
DROP POLICY IF EXISTS delete_dms ON public.direct_messages;
CREATE POLICY delete_dms ON public.direct_messages
    FOR DELETE
    TO authenticated
    USING (sender_id = auth.uid()::text);
