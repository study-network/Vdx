import { NextResponse } from 'next/server';
import { decryptSelectionWayPayload } from '@/lib/selection-way-crypto';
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

            // Normalize batches to the standard VidyaX batch format
            // so /api/batches route mapper picks up the correct fields
            const rawBatches: any[] = decryptedData.batches || [];
            const normalizedBatches = rawBatches.map((batch: any) => ({
                id: batch.id,
                title: batch.title,
                description: batch.description || '',
                instructor: batch.teacherName || batch.instructor || 'Selection Way',
                price: String(batch.discount_price || batch.price || '0'),
                originalPrice: String(batch.price || '0'),
                discount_price: batch.discount_price,
                status: batch.is_live ? 'LIVE' : 'RECORDED',
                is_live: batch.is_live,
                is_recorded: batch.is_recorded,
                is_free: batch.is_free,
                banner: batch.banner || null,
                bannerImage: batch.banner || null,
                validity: batch.validity || '',
                category: batch.category?.categoryName || '',
                source: 'selectionway',
            }));

            return NextResponse.json({
                success: true,
                data: normalizedBatches,
                totalItems: decryptedData.batchCount || normalizedBatches.length,
            });
        } catch (error: any) {
            console.error('[SW Aggregate API] Error:', error);
            return NextResponse.json({
                success: false,
                error: 'Failed to fetch and decrypt batches',
            }, { status: 502 });
        }
    });
}
