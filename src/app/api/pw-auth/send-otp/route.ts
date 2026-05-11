import { NextResponse } from 'next/server';
import { securedHandler, sanitize } from '@/lib/api-auth';
import { AUTH_RATE_LIMIT } from '@/lib/rate-limiter';

const PW_THOR_BASE = 'https://pwthor.live/api';

const COMMON_HEADERS: Record<string, string> = {
    'accept': '*/*',
    'content-type': 'application/json',
    'origin': 'https://pwthor.live',
    'referer': 'https://pwthor.live/auth',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36',
};

export async function POST(request: Request) {
    return securedHandler(request, async () => {
        const body = await request.json();
        const phoneNumber = sanitize(body.phoneNumber, 15);

        // Validate phone number (Indian format: 10 digits)
        if (!phoneNumber || !/^\d{10}$/.test(phoneNumber)) {
            return NextResponse.json(
                { success: false, error: 'Invalid phone number. Enter 10 digit number.' },
                { status: 400 }
            );
        }

        // Generate a unique anon_id for this session
        const anonId = body.anonId || crypto.randomUUID();

        try {
            const res = await fetch(`${PW_THOR_BASE}/auth/login`, {
                method: 'POST',
                headers: {
                    ...COMMON_HEADERS,
                    'cookie': `anon_id=${anonId}`,
                },
                body: JSON.stringify({ phoneNumber }),
                signal: AbortSignal.timeout(15000),
            });

            const data = await res.json();

            return NextResponse.json({
                success: res.ok && data.success !== false,
                message: data.message || (res.ok ? 'OTP sent successfully' : 'Failed to send OTP'),
                anonId, // Return so Flutter can use it for verify-otp
            }, { status: res.ok ? 200 : res.status });
        } catch (e: any) {
            console.error('[pw-auth/send-otp] Error:', e.message);
            return NextResponse.json(
                { success: false, error: 'Failed to send OTP. Please try again.' },
                { status: 502 }
            );
        }
    }, { rateConfig: AUTH_RATE_LIMIT });
}
