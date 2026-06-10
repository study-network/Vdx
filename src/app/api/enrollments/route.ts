export const maxDuration = 10;
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler } from '@/lib/api-auth';
import { AUTH_RATE_LIMIT } from '@/lib/rate-limiter';

// GET: Fetch enrollments for a user (Public/User)
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const userId = searchParams.get('userId');
            const appId = searchParams.get('appId');

            if (!userId) {
                return NextResponse.json({ success: false, error: 'userId is required' }, { status: 400 });
            }

            let query = supabaseAdmin
                .from('enrollments')
                .select(`
                    *,
                    batch:batches (*)
                `)
                .eq('userId', userId);

            if (appId) {
                query = query.eq('appId', appId);
            }

            const { data, error } = await query.order('enrolledAt', { ascending: false });
            if (error) throw error;

            return NextResponse.json({ success: true, data: data || [] });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    });
}

// POST: Enroll user in a batch (Public/User - Rate Limited)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
        try {
            const body = await request.json();

            if (!body.userId || !body.batchId || !body.appId) {
                return NextResponse.json({ success: false, error: 'userId, batchId, and appId are required' }, { status: 400 });
            }

            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            let internalBatchId = body.batchId;

            if (!uuidRegex.test(internalBatchId)) {
                const hex32 = internalBatchId.replace(/[^0-9a-f]/ig, '').padEnd(32, '0');
                internalBatchId = hex32.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');

                await supabaseAdmin.from('batches').upsert({
                    id: internalBatchId,
                    appId: body.appId,
                    title: body.batchTitle || 'External Batch',
                    bannerImage: body.batchImage || '',
                    price: '0'
                }, { onConflict: 'id' });
            }

            const { data: existing } = await supabaseAdmin
                .from('enrollments')
                .select('id')
                .eq('userId', body.userId)
                .eq('batchId', internalBatchId)
                .maybeSingle();

            if (existing) {
                return NextResponse.json({ success: true, data: existing, message: 'Already enrolled' });
            }

            const { data, error } = await supabaseAdmin
                .from('enrollments')
                .insert({
                    userId: body.userId,
                    batchId: internalBatchId,
                    appId: body.appId,
                })
                .select(`
                    *,
                    batch:batches (*)
                `)
                .single();

            if (error) throw error;
            return NextResponse.json({ success: true, data }, { status: 201 });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    }, { rateConfig: AUTH_RATE_LIMIT });
}

// DELETE: Unenroll (Public/User)
export async function DELETE(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const userId = searchParams.get('userId');
            const batchId = searchParams.get('batchId');

            if (!userId || !batchId) {
                return NextResponse.json({ success: false, error: 'userId and batchId are required' }, { status: 400 });
            }

            const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
            let internalBatchId = batchId;

            if (!uuidRegex.test(internalBatchId)) {
                const hex32 = internalBatchId.replace(/[^0-9a-f]/ig, '').padEnd(32, '0');
                internalBatchId = hex32.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5');
            }

            const { error } = await supabaseAdmin
                .from('enrollments')
                .delete()
                .eq('userId', userId)
                .eq('batchId', internalBatchId);

            if (error) throw error;
            return NextResponse.json({ success: true, message: 'Unenrolled successfully' });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    });
}
