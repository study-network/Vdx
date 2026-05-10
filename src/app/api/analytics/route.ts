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

            // Get batch count
            const { count: batchCount } = await supabaseAdmin
                .from('batches')
                .select('*', { count: 'exact', head: true })
                .eq('appId', appId);

            // Get enrollment count
            const { count: enrollmentCount } = await supabaseAdmin
                .from('enrollments')
                .select('*', { count: 'exact', head: true })
                .eq('appId', appId);

            // Get unique users count
            const { data: uniqueUsers } = await supabaseAdmin
                .from('enrollments')
                .select('userId')
                .eq('appId', appId);
            const uniqueUserCount = new Set((uniqueUsers || []).map((u: any) => u.userId)).size;

            // Get top batches by enrollment
            const { data: enrollments } = await supabaseAdmin
                .from('enrollments')
                .select(`
                    batchId,
                    batch:batches (title, status)
                `)
                .eq('appId', appId);

            const batchEnrollmentMap: Record<string, { title: string; status: string; count: number }> = {};
            (enrollments || []).forEach((e: any) => {
                const bId = e.batchId;
                if (!batchEnrollmentMap[bId]) {
                    batchEnrollmentMap[bId] = {
                        title: e.batch?.title || 'Unknown',
                        status: e.batch?.status || 'DRAFT',
                        count: 0,
                    };
                }
                batchEnrollmentMap[bId].count++;
            });

            const topBatches = Object.entries(batchEnrollmentMap)
                .map(([id, data]) => ({ id, ...data }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 5);

            // Get recent enrollments
            const { data: recentEnrollments } = await supabaseAdmin
                .from('enrollments')
                .select(`
                    userId,
                    enrolledAt,
                    batch:batches (title)
                `)
                .eq('appId', appId)
                .order('enrolledAt', { ascending: false })
                .limit(10);

            // Get subject count
            const { data: batches } = await supabaseAdmin
                .from('batches')
                .select('id')
                .eq('appId', appId);
            const batchIds = (batches || []).map((b: any) => b.id);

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
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { adminOnly: true });
}
