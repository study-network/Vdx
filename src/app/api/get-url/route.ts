import { NextResponse } from 'next/server';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';
import { autoDecrypt } from '@/lib/decrypt';

import { getUpstreamUrl } from '@/lib/upstream';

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

        const UPSTREAM = await getUpstreamUrl('pw/video');

        if (!UPSTREAM) {
            return NextResponse.json({
                success: false,
                error: 'Upstream API not configured. Please set the Backend API URL in Admin Panel → Settings.',
                not_configured: true,
            }, { status: 503 });
        }

        const url = `${UPSTREAM}?batchId=${encodeURIComponent(batchId)}&childId=${encodeURIComponent(childId)}&subjectId=${encodeURIComponent(subjectId)}`;
        
        console.log(`[get-url] Fetching: ${url}`);
        const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
        
        console.log(`[get-url] Upstream status: ${res.status}`);

        if (!res.ok) {
            let errorBody = '';
            try { errorBody = await res.text(); } catch {}
            console.error(`[get-url] Upstream error: ${res.status} - ${errorBody}`);
            return NextResponse.json({ 
                success: false, 
                error: `Upstream returned ${res.status}`,
                details: errorBody ? (() => { try { return JSON.parse(errorBody); } catch { return errorBody; } })() : null,
                params: { batchId, childId, subjectId }
            }, { status: 502 });
        }

        let data = await res.json();
        console.log(`[get-url] Raw response keys:`, Object.keys(data));
        
        // Auto-decrypt if upstream returns encrypted data
        data = await autoDecrypt(data);
        console.log(`[get-url] Decrypted data:`, JSON.stringify(data).substring(0, 300));

        // Normalize: combine url + signedUrl if both present
        // Upstream format: { success: true, data: { url: "...master.mpd", signedUrl: "?URLPrefix=..." } }
        // Or: { success: true, data: [{ url: "...master.mpd", signedUrl: "?URLPrefix=..." }] }
        const normalize = (item: any) => {
            if (item && item.url && item.signedUrl) {
                return { ...item, url: item.url + item.signedUrl };
            }
            return item;
        };

        if (data?.data && Array.isArray(data.data)) {
            data.data = data.data.map(normalize);
        } else if (data?.data && typeof data.data === 'object') {
            data.data = normalize(data.data);
        }

        // Wrap in consistent success format if not already
        if (data?.success === undefined) {
            data = { success: true, data: data };
        }

        return NextResponse.json(data);
    }, { rateConfig: HEAVY_RATE_LIMIT });
}
