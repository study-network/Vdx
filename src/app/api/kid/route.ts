import { NextResponse } from 'next/server';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';

const UPSTREAM = 'https://apiserverpro.vercel.app/api/pw/kid';

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const mpdUrl = sanitizeParam(searchParams.get('mpdUrl'));

        if (!mpdUrl) {
            return NextResponse.json({ success: false, error: 'mpdUrl is required' }, { status: 400 });
        }

        const url = `${UPSTREAM}?mpdUrl=${encodeURIComponent(mpdUrl)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) });

        if (!res.ok) {
            return NextResponse.json({ success: false, error: `Upstream returned ${res.status}` }, { status: 502 });
        }

        const data = await res.json();
        return NextResponse.json(data);
    }, HEAVY_RATE_LIMIT);
}
