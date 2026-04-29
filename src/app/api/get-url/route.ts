import { NextResponse } from 'next/server';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';
import { autoDecrypt } from '@/lib/decrypt';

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
        
        console.log(`[get-url] Fetching: ${url}`);
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
        
        console.log(`[get-url] Upstream status: ${res.status}`);

        if (!res.ok) {
            // Read the error body for debugging
            let errorBody = '';
            try { errorBody = await res.text(); } catch {}
            console.error(`[get-url] Upstream error: ${res.status} - ${errorBody}`);
            return NextResponse.json({ 
                success: false, 
                error: `Upstream returned ${res.status}`,
                details: errorBody ? JSON.parse(errorBody) : null,
                params: { batchId, childId, subjectId }
            }, { status: 502 });
        }

        let data = await res.json();
        console.log(`[get-url] Raw response keys:`, Object.keys(data));
        
        // Auto-decrypt if upstream returns encrypted data
        data = await autoDecrypt(data);
        console.log(`[get-url] Decrypted response type:`, typeof data, Array.isArray(data) ? `array[${data.length}]` : '');

        return NextResponse.json(data);
    }, HEAVY_RATE_LIMIT);
}
