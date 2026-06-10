export const maxDuration = 15;

import { NextResponse } from 'next/server';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { autoDecrypt } from '@/lib/decrypt';

import { getUpstreamUrl } from '@/lib/upstream';

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const batchId = sanitizeParam(searchParams.get('BatchId') ?? searchParams.get('batchId'));
        const subjectId = sanitizeParam(searchParams.get('SubjectId') ?? searchParams.get('subjectId'));
        const contentId = sanitizeParam(searchParams.get('ContentId') ?? searchParams.get('contentId'));

        if (!batchId || !subjectId || !contentId) {
            return NextResponse.json(
                { success: false, error: 'BatchId, SubjectId, and ContentId are required' },
                { status: 400 }
            );
        }

        const UPSTREAM = await getUpstreamUrl('pw/attachments-url');

        // If upstream URL not configured in Admin Panel → Settings → Backend API URL
        if (!UPSTREAM) {
            return NextResponse.json({
                success: false,
                error: 'Notes API not configured. Please set the Backend API URL in Admin Panel → Settings.',
                not_configured: true,
            }, { status: 503 });
        }

        const url = `${UPSTREAM}?BatchId=${encodeURIComponent(batchId)}&SubjectId=${encodeURIComponent(subjectId)}&ContentId=${encodeURIComponent(contentId)}`;

        try {
            const res = await fetch(url, { signal: AbortSignal.timeout(12000) });

            if (!res.ok) {
                return NextResponse.json(
                    { success: false, error: `Upstream returned ${res.status}` },
                    { status: 502 }
                );
            }

            let data = await res.json();
            // Auto-decrypt if upstream returns encrypted data
            data = await autoDecrypt(data);

            return NextResponse.json(data, {
                headers: {
                    // Attachment URLs are relatively stable — cache for 5 minutes
                    'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
                },
            });
        } catch (fetchError: any) {
            console.error('[attachments] Fetch error:', fetchError.message, 'url:', url);
            return NextResponse.json(
                { success: false, error: `Upstream request failed: ${fetchError.message}` },
                { status: 502 }
            );
        }
    });
}
