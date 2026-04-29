import { NextResponse } from 'next/server';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';

const UPSTREAM = 'https://apiserverpro.vercel.app/api/pw/get-url';

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const batchId = sanitizeParam(searchParams.get('batchId'));
        const childId = sanitizeParam(searchParams.get('childId'));
        const subjectId = sanitizeParam(searchParams.get('subjectId'));

        if (!batchId || !childId || !subjectId) {
            return NextResponse.json(
                { success: false, error: 'batchId, childId, and subjectId are required' },
                { status: 400 }
            );
        }

        const url = `${UPSTREAM}?batchId=${encodeURIComponent(batchId)}&childId=${encodeURIComponent(childId)}&subjectId=${encodeURIComponent(subjectId)}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) });

        if (!res.ok) {
            return NextResponse.json({ success: false, error: `Upstream returned ${res.status}` }, { status: 502 });
        }

        const data = await res.json();
        return NextResponse.json(data);
    }, HEAVY_RATE_LIMIT);
}
