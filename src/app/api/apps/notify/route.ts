import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// POST: Increment notify count (installs column used for UPCOMING apps)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();
            const { appId } = body;
            if (!appId) return NextResponse.json({ success: false, error: 'appId required' }, { status: 400 });

            // Fetch current count
            const { data: app, error: fetchError } = await supabaseAdmin
                .from('apps')
                .select('installs')
                .eq('id', appId)
                .single();
                
            if (fetchError) throw fetchError;

            const currentCount = app?.installs || 0;

            // Increment
            const { error: updateError } = await supabaseAdmin
                .from('apps')
                .update({ installs: currentCount + 1 })
                .eq('id', appId);
                
            if (updateError) throw updateError;

            return NextResponse.json({ success: true, count: currentCount + 1 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }); // No adminOnly flag, meaning any authenticated user can call this
}
