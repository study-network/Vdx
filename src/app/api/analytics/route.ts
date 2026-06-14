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

            // Consolidate queries to reduce redundant database load and network overhead, while avoiding unbounded table scans/sorts
            const [
                { count: batchCount, data: batches },
                { count: enrollmentCount },
                { data: enrollments },
                { data: recentEnrollments }
            ] = await Promise.all([
                supabaseAdmin.from('batches').select('id', { count: 'exact' }).eq('appId', appId),
                supabaseAdmin.from('enrollments').select('*', { count: 'exact', head: true }).eq('appId', appId),
                supabaseAdmin.from('enrollments').select(`
                    userId,
                    batchId,
                    batch:batches (title, status)
                `).eq('appId', appId),
                supabaseAdmin.from('enrollments').select(`
                    userId,
                    enrolledAt,
                    batch:batches (title)
                `).eq('appId', appId).order('enrolledAt', { ascending: false }).limit(10)
            ]);

            const uniqueUserIds = new Set<string>();
            const batchEnrollmentMap: Record<string, { title: string; status: string; count: number }> = {};

            const enrollmentList = enrollments || [];
            for (let i = 0; i < enrollmentList.length; i++) {
                const e = enrollmentList[i] as { userId?: string; batchId?: string; batch?: { title?: string; status?: string } | { title?: string; status?: string }[] };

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

            const topBatches = [];
            for (const id in batchEnrollmentMap) {
                topBatches.push({ id, ...batchEnrollmentMap[id] });
            }
            topBatches.sort((a, b) => b.count - a.count);
            const top5Batches = topBatches.slice(0, 5);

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
                    uniqueUserCount: uniqueUserIds.size,
                    subjectCount,
                    topBatches: top5Batches,
                    recentEnrollments: recentEnrollments || [],
                }
            });
        } catch (error: unknown) {
            return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
        }
    }, { adminOnly: true });
}
