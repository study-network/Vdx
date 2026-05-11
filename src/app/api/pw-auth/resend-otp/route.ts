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
        const anonId = sanitize(body.anonId, 50);
        // smsType: 0 = SMS only, 1 = WhatsApp
        const smsType = body.smsType === 1 ? '1' : '0';

        if (!phoneNumber || !/^\d{10}$/.test(phoneNumber)) {
            return NextResponse.json(
                { success: false, error: 'Invalid phone number.' },
                { status: 400 }
            );
        }

        try {
            const res = await fetch(`${PW_THOR_BASE}/auth/resend-otp?smsType=${smsType}`, {
                method: 'POST',
                headers: {
                    ...COMMON_HEADERS,
                    'cookie': `anon_id=${anonId || crypto.randomUUID()}`,
                },
                body: JSON.stringify({ phoneNumber }),
                signal: AbortSignal.timeout(15000),
            });

            const data = await res.json();

            return NextResponse.json({
                success: res.ok && data.success !== false,
                message: data.message || (smsType === '1' ? 'OTP sent via WhatsApp' : 'OTP resent via SMS'),
            }, { status: res.ok ? 200 : res.status });
        } catch (e: any) {
            console.error('[pw-auth/resend-otp] Error:', e.message);
            return NextResponse.json(
                { success: false, error: 'Failed to resend OTP.' },
                { status: 502 }
            );
        }
    }, { rateConfig: AUTH_RATE_LIMIT });
}
