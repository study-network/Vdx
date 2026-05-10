import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// One-time migration: adds missing columns to the books table
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const supabase = supabaseAdmin;

        try {
            // Use rpc to run raw SQL — add columns if they don't exist
            const { error } = await supabase.rpc('exec_sql', {
                query: `
                    ALTER TABLE books ADD COLUMN IF NOT EXISTS "fileUrl" TEXT DEFAULT '';
                    ALTER TABLE books ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
                `
            });

            if (error) {
                // Fallback: if RPC doesn't exist, return instructions
                return NextResponse.json({
                    success: false,
                    error: error.message,
                    instructions: 'Run this SQL in Supabase Dashboard > SQL Editor:\n\nALTER TABLE books ADD COLUMN IF NOT EXISTS "fileUrl" TEXT DEFAULT \'\';\nALTER TABLE books ADD COLUMN IF NOT EXISTS description TEXT DEFAULT \'\';'
                }, { status: 500 });
            }

            return NextResponse.json({ success: true, message: 'Migration complete: fileUrl and description columns added to books table.' });
        } catch (err: any) {
            return NextResponse.json({
                success: false,
                error: err.message,
                instructions: 'Run this SQL in Supabase Dashboard > SQL Editor:\n\nALTER TABLE books ADD COLUMN IF NOT EXISTS "fileUrl" TEXT DEFAULT \'\';\nALTER TABLE books ADD COLUMN IF NOT EXISTS description TEXT DEFAULT \'\';'
            }, { status: 500 });
        }
    }, { adminOnly: true });
}
