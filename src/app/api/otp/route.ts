import { NextResponse } from 'next/server';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';
import { autoDecrypt } from '@/lib/decrypt';

import { getUpstreamUrl } from '@/lib/upstream';

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const kid = sanitizeParam(searchParams.get('kid'));

        if (!kid) {
            return NextResponse.json({ success: false, error: 'kid is required' }, { status: 400 });
        }

        const UPSTREAM = await getUpstreamUrl('pw/otp');
        if (!UPSTREAM) {
            return NextResponse.json({ success: false, error: 'Upstream API not configured in Admin Panel → Settings', not_configured: true }, { status: 503 });
        }
        const url = `${UPSTREAM}?kid=${encodeURIComponent(kid)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) });

        if (!res.ok) {
            return NextResponse.json({ success: false, error: `Upstream returned ${res.status}` }, { status: 502 });
        }

        let data = await res.json();
        // Auto-decrypt if upstream returns encrypted data
        data = await autoDecrypt(data);

        return NextResponse.json(data);
    }, { rateConfig: HEAVY_RATE_LIMIT });
}
