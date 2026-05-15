import { NextResponse } from 'next/server';
import { decryptSelectionWayPayload } from '@/lib/selection-way-crypto';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';

const SW_BASE_URL = 'https://sw.nextmate.site';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const batchId = sanitizeParam(searchParams.get('id'));

        if (!batchId) {
            return NextResponse.json({ success: false, error: 'id parameter is required' }, { status: 400 });
        }

        try {
            const res = await fetch(`${SW_BASE_URL}/api/batch-contents?id=${batchId}`, {
                signal: AbortSignal.timeout(15000),
            });

            if (!res.ok) {
                throw new Error(`Upstream returned ${res.status}`);
            }

            const encryptedPayload = await res.json();
            
            // Decrypt on the server
            const decryptedData = decryptSelectionWayPayload(encryptedPayload);

            return NextResponse.json({
                success: true,
                data: decryptedData,
            });
        } catch (error: any) {
            console.error('[SW Batch Contents API] Error:', error);
            return NextResponse.json({
                success: false,
                error: 'Failed to fetch and decrypt batch contents',
            }, { status: 502 });
        }
    }, { rateConfig: HEAVY_RATE_LIMIT });
}
