import { NextResponse } from 'next/server';
import { decryptSelectionWayPayload } from '@/lib/selection-way-crypto';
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

            // Normalize to VidyaX subjects/chapters structure
            // decryptedData.classes.classes = array of { topicName, topicId, classes: [...lectures] }
            const topics: any[] = decryptedData?.classes?.classes || [];
            const course = decryptedData?.classes?.course || {};

            const normalizedSubjects = topics.map((topic: any) => ({
                id: topic.topicId,
                name: topic.topicName,
                title: topic.topicName,
                chapters: (topic.classes || []).map((lecture: any) => ({
                    id: lecture._id || lecture.classId,
                    title: lecture.title || lecture.description,
                    description: lecture.description || '',
                    teacherName: lecture.teacherName || '',
                    videoUrl: lecture.class_link || '',
                    class_link: lecture.class_link || '',
                    startDate: lecture.startDate || '',
                    isLive: lecture.isLive || false,
                    isFree: lecture.isFree || false,
                    pdfs: (lecture.classPdf || []).map((pdf: any) => ({
                        name: pdf.name,
                        url: pdf.url,
                    })),
                    source: 'selectionway',
                })),
            }));

            return NextResponse.json({
                success: true,
                data: {
                    batchId,
                    courseTitle: course.title || '',
                    subjects: normalizedSubjects,
                },
            });
        } catch (error: any) {
            console.error('[SW Batch Contents API] Error:', error);
            return NextResponse.json({
                success: false,
                error: 'Failed to fetch and decrypt batch contents',
            }, { status: 502 });
        }
    });
}
