import { NextResponse } from 'next/server';
import { securedHandler, sanitize } from '@/lib/api-auth';
import { AUTH_RATE_LIMIT } from '@/lib/rate-limiter';
import { createClient } from '@supabase/supabase-js';

const PW_THOR_BASE = 'https://pwthor.live/api';

const COMMON_HEADERS: Record<string, string> = {
    'accept': '*/*',
    'content-type': 'application/json',
    'origin': 'https://pwthor.live',
    'referer': 'https://pwthor.live/auth',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36',
};

function getSupabase() {
    return createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
}

/** Decode JWT exp claim without verifying signature */
function getJwtExpiry(jwt: string): Date {
    try {
        const payload = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64').toString());
        return new Date(payload.exp * 1000);
    } catch {
        // Default: 15 days from now
        return new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);
    }
}

export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const body = await request.json();
        const phoneNumber = sanitize(body.phoneNumber, 15);
        const otp = sanitize(body.otp, 10);
        const anonId = sanitize(body.anonId, 50);
        const firebaseUid = sanitize(body.firebaseUid, 50);

        // Validate inputs
        if (!phoneNumber || !/^\d{10}$/.test(phoneNumber)) {
            return NextResponse.json(
                { success: false, error: 'Invalid phone number.' },
                { status: 400 }
            );
        }
        if (!otp || !/^\d{4,6}$/.test(otp)) {
            return NextResponse.json(
                { success: false, error: 'Invalid OTP. Enter 4-6 digit code.' },
                { status: 400 }
            );
        }
        if (!firebaseUid) {
            return NextResponse.json(
                { success: false, error: 'Firebase UID is required.' },
                { status: 400 }
            );
        }

        try {
            const res = await fetch(`${PW_THOR_BASE}/auth/verify-otp`, {
                method: 'POST',
                headers: {
                    ...COMMON_HEADERS,
                    'cookie': `anon_id=${anonId || crypto.randomUUID()}`,
                },
                body: JSON.stringify({ phoneNumber, otp }),
                signal: AbortSignal.timeout(15000),
            });

            const data = await res.json();

            if (!res.ok || !data.success || !data.accessToken) {
                return NextResponse.json({
                    success: false,
                    error: data.message || 'OTP verification failed.',
                }, { status: res.status >= 400 ? res.status : 401 });
            }

            // Calculate expiry from JWT
            const expiresAt = getJwtExpiry(data.accessToken);
            const finalAnonId = anonId || crypto.randomUUID();

            // Store tokens in Supabase
            const supabase = getSupabase();
            const { error: dbError } = await supabase
                .from('pw_tokens')
                .upsert({
                    userId: firebaseUid,
                    pwUserId: data.user?.id || null,
                    pwName: data.user?.name || null,
                    pwPhone: phoneNumber,
                    accessToken: data.accessToken,
                    refreshToken: data.refreshToken,
                    anonId: finalAnonId,
                    expiresAt: expiresAt.toISOString(),
                    updatedAt: new Date().toISOString(),
                }, { onConflict: 'userId' });

            if (dbError) {
                console.error('[pw-auth/verify-otp] DB error:', dbError.message);
                // Still return tokens even if DB save fails (Flutter stores locally too)
            }

            return NextResponse.json({
                success: true,
                message: data.message || 'OTP verified successfully.',
                pwUser: {
                    id: data.user?.id,
                    name: data.user?.name,
                    photoUrl: data.user?.photoUrl,
                },
                accessToken: data.accessToken,
                refreshToken: data.refreshToken,
                anonId: finalAnonId,
                expiresAt: expiresAt.toISOString(),
            });
        } catch (e: any) {
            console.error('[pw-auth/verify-otp] Error:', e.message);
            return NextResponse.json(
                { success: false, error: 'Verification failed. Please try again.' },
                { status: 502 }
            );
        }
    }, { rateConfig: AUTH_RATE_LIMIT });
}
