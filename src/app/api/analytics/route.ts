import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';

// GET: Fetch analytics for an app (Admin only)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const appId = searchParams.get('appId');

            if (!appId) {
                return NextResponse.json({ success: false, error: 'appId is required' }, { status: 400 });
            }

            // ⚡ Bolt: Run combined queries in parallel to reduce DB queries and latency
            const [
                { data: batches, count: batchCount },
                { data: enrollments, count: enrollmentCount },
                { data: recentEnrollments }
            ] = await Promise.all([
                supabaseAdmin.from('batches').select('id', { count: 'exact' }).eq('appId', appId),
                supabaseAdmin.from('enrollments').select(`
                    userId,
                    batchId,
                    batch:batches (title, status)
                `, { count: 'exact' }).eq('appId', appId),
                supabaseAdmin.from('enrollments').select(`
                    userId,
                    enrolledAt,
                    batch:batches (title)
                `).eq('appId', appId).order('enrolledAt', { ascending: false }).limit(10)
            ]);

            const uniqueUserIds = new Set<string>();
            const batchEnrollmentMap: Record<string, { title: string; status: string; count: number }> = {};

            // ⚡ Bolt: Single-pass loop to calculate unique users and batch enrollments efficiently
            if (enrollments) {
                for (let i = 0; i < enrollments.length; i++) {
                    const e = enrollments[i] as unknown as { userId: string; batchId: string; batch?: { title?: string; status?: string } | { title?: string; status?: string }[] };
                    if (e.userId) uniqueUserIds.add(e.userId);

                    const bId = e.batchId;
                    if (bId) {
                        if (!batchEnrollmentMap[bId]) {
                            batchEnrollmentMap[bId] = {
                                title: (Array.isArray(e.batch) ? e.batch[0]?.title : e.batch?.title) || 'Unknown',
                                status: (Array.isArray(e.batch) ? e.batch[0]?.status : e.batch?.status) || 'DRAFT',
                                count: 0,
                            };
                        }
                        batchEnrollmentMap[bId].count++;
                    }
                }
            }
            const uniqueUserCount = uniqueUserIds.size;

            const topBatches = Object.entries(batchEnrollmentMap)
                .map(([id, data]) => ({ id, ...data }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 5);
            const batchIds = (batches || []).map((b: { id: string }) => b.id);

            let subjectCount = 0;
            if (batchIds.length > 0) {
                const { count: sCount } = await supabaseAdmin
                    .from('subjects')
                    .select('*', { count: 'exact', head: true })
                    .in('batchId', batchIds);
                subjectCount = sCount || 0;
            }

            return NextResponse.json({
                success: true,
                data: {
                    batchCount: batchCount || 0,
                    enrollmentCount: enrollmentCount || 0,
                    uniqueUserCount,
                    subjectCount,
                    topBatches,
                    recentEnrollments: recentEnrollments || [],
                }
            });
        } catch (error: unknown) {
            return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
        }
    }, { adminOnly: true });
}
