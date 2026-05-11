import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';
import { AUTH_RATE_LIMIT } from '@/lib/rate-limiter';

// POST: Register or update FCM token (Public/User - Rate Limited)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();

            const token = typeof body.token === 'string' ? body.token.trim() : '';
            const userId = typeof body.userId === 'string' ? body.userId.trim() : 'anonymous';
            const platform = typeof body.platform === 'string' ? body.platform.trim() : 'android';

            if (!token) {
                return NextResponse.json({ success: false, error: 'Token is required' }, { status: 400 });
            }

            // Upsert — if token already exists, update userId and timestamp
            const { error } = await supabaseAdmin
                .from('fcm_tokens')
                .upsert(
                    { token, userId, platform, updatedAt: new Date().toISOString() },
                    { onConflict: 'token' }
                );

            if (error) throw error;
            return NextResponse.json({ success: true });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { rateConfig: AUTH_RATE_LIMIT });
}
