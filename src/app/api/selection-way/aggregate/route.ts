import { NextResponse } from 'next/server';
import { decryptSelectionWayPayload } from '@/lib/selection-way-crypto';
import { HEAVY_RATE_LIMIT } from '@/lib/rate-limiter';
import { securedHandler } from '@/lib/api-auth';

const SW_BASE_URL = 'https://sw.nextmate.site';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const res = await fetch(`${SW_BASE_URL}/api/aggregate`, {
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
            console.error('[SW Aggregate API] Error:', error);
            return NextResponse.json({
                success: false,
                error: 'Failed to fetch and decrypt batches',
            }, { status: 502 });
        }
    }, { rateConfig: HEAVY_RATE_LIMIT });
}
