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

            // Run independent queries in parallel to reduce latency
            // ⚡ Bolt Optimization: Combined multiple table queries into single passes
            const [
                { data: enrollments, count: enrollmentCount },
                { data: batches, count: batchCount },
                { data: recentEnrollments }
            ] = await Promise.all([
                supabaseAdmin.from('enrollments').select('userId, batchId', { count: 'exact' }).eq('appId', appId),
                supabaseAdmin.from('batches').select('id, title, status', { count: 'exact' }).eq('appId', appId),
                supabaseAdmin.from('enrollments').select(`
                    userId,
                    enrolledAt,
                    batch:batches (title)
                `).eq('appId', appId).order('enrolledAt', { ascending: false }).limit(10)
            ]);

            // Single-pass Node.js aggregations for enrollments
            const uniqueUsers = new Set<string>();
            const batchEnrollmentMap: Record<string, { count: number }> = {};

            for (let i = 0; i < (enrollments?.length || 0); i++) {
                const e = enrollments![i];
                if (e.userId) uniqueUsers.add(e.userId);

                if (e.batchId) {
                    batchEnrollmentMap[e.batchId] = batchEnrollmentMap[e.batchId] || { count: 0 };
                    batchEnrollmentMap[e.batchId].count++;
                }
            }

            const uniqueUserCount = uniqueUsers.size;

            // Map batch details
            type BatchType = { id: string, title?: string, status?: string };
            const batchDetailsMap = new Map((batches || []).map((b: BatchType) => [b.id, b]));
            const topBatches = Object.entries(batchEnrollmentMap)
                .map(([id, data]) => {
                    const batch = batchDetailsMap.get(id) as BatchType | undefined;
                    return {
                        id,
                        title: batch?.title || 'Unknown',
                        status: batch?.status || 'DRAFT',
                        count: data.count
                    };
                })
                .sort((a, b) => b.count - a.count)
                .slice(0, 5);

            const batchIds = (batches || []).map((b: BatchType) => b.id);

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
