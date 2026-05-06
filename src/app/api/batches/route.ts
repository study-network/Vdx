import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { autoDecrypt } from '@/lib/decrypt';

// GET: Fetch batches - either from our DB or proxied from an external API
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const appId = searchParams.get('appId');

        if (!appId) {
            // No appId = return all batches from our DB
            const { data: batches, error } = await supabaseAdmin
                .from('batches')
                .select('*')
                .order('createdAt', { ascending: false });
            if (error) throw error;
            return NextResponse.json({ success: true, count: batches?.length || 0, data: batches });
        }

        // Check if this app has an external batchesApi configured
        const { data: app, error: appError } = await supabaseAdmin
            .from('apps')
            .select('apiConfig')
            .eq('id', appId)
            .single();

        if (appError) {
            // App not found or error — fall back to internal DB
            console.warn('Could not fetch app config, falling back to DB:', appError.message);
        }

        const externalBatchesApi = app?.apiConfig?.batchesApi;

        if (externalBatchesApi && externalBatchesApi.trim() !== '') {
            // ===== EXTERNAL API MODE =====
            // Proxy the request to the external API
            try {
                const externalRes = await fetch(externalBatchesApi, {
                    method: 'GET',
                    headers: { 'Accept': 'application/json' },
                    signal: AbortSignal.timeout(10000), // 10s timeout
                });

                if (!externalRes.ok) {
                    throw new Error(`External API returned ${externalRes.status}`);
                }

                let externalData = await externalRes.json();

                // Auto-decrypt if the response is encrypted (Delta API uses AES-GCM)
                externalData = await autoDecrypt(externalData);

                // Try to normalize the response
                // Support common formats: { data: [...] }, { results: [...] }, { batches: [...] }, or direct array
                let normalizedBatches: any[] = [];

                if (Array.isArray(externalData)) {
                    normalizedBatches = externalData;
                } else if (externalData.data && Array.isArray(externalData.data)) {
                    normalizedBatches = externalData.data;
                } else if (externalData.results && Array.isArray(externalData.results)) {
                    normalizedBatches = externalData.results;
                } else if (externalData.batches && Array.isArray(externalData.batches)) {
                    normalizedBatches = externalData.batches;
                } else {
                    // Unknown format — wrap in array if it's an object
                    normalizedBatches = [externalData];
                }

                // Log raw fields of first batch to diagnose mapping issues
                if (normalizedBatches.length > 0) {
                    const firstRaw = normalizedBatches[0];
                    console.log('[batches] Raw field names:', Object.keys(firstRaw));
                    console.log('[batches] Raw first batch:', JSON.stringify(firstRaw).substring(0, 800));
                }

                // Map external fields to our standard format so Flutter always gets consistent data
                const mappedBatches = normalizedBatches.map((batch: any, index: number) => {
                    // Try every known image field variant
                    const imageUrl =
                        batch.imageUrl ||
                        batch.bannerImageUrl ||
                        batch.previewImage ||
                        batch.bannerImage ||
                        batch.banner ||
                        batch.image ||
                        batch.thumbnail ||
                        batch.thumbnailUrl ||
                        batch.coverImage ||
                        batch.coverImageUrl ||
                        batch.imgUrl ||
                        batch.photo ||
                        batch.batchImage ||
                        batch.courseImage ||
                        batch.icon ||
                        batch.iconUrl ||
                        batch.batchIcon ||
                        // nested image objects
                        batch.images?.banner ||
                        batch.images?.thumbnail ||
                        batch.media?.banner ||
                        batch.media?.image ||
                        '';

                    return {
                        id: batch._id || batch.id || batch.batchId || batch.slug || `ext-${index}`,
                        title: batch.batchName || batch.batch_name || batch.name || batch.title || batch.courseName || 'Untitled',
                        description: batch.description || batch.desc || batch.details || '',
                        instructor: batch.byName || batch.instructorName || batch.instructor || batch.teacher || batch.teacherName || batch.teacher_name || batch.facultyName || '',
                        price: String(batch.feeAmount || batch.fee || batch.price || batch.amount || batch.originalBatchPrice || '0'),
                        status: batch.status || (batch.isActive !== false ? 'LIVE' : 'DRAFT'),
                        bannerImage: imageUrl,
                        appId: appId,
                        source: 'external',
                        externalId: batch._id || batch.id || batch.batchId || '',
                        slug: batch.slug || batch.batchSlug || '',
                        language: batch.language || batch.medium || '',
                        classInfo: batch.class || batch.classInfo || batch.className || '',
                        startDate: batch.startDate || batch.start_date || batch.batchStartDate || '',
                        feeType: batch.feeType || batch.fee_type || '',
                        enrollmentCount: batch.enrollmentCount || batch.totalEnrollments || batch.enrolledUsers || batch.enrolledStudents || 0,
                    };
                });

                // Debug mode: return raw field names for diagnosis
                const isDebug = new URL(request.url).searchParams.get('debug') === 'true';
                const debugInfo = isDebug && normalizedBatches.length > 0 ? {
                    rawKeys: Object.keys(normalizedBatches[0]),
                    rawFirstBatch: normalizedBatches[0],
                } : undefined;

                return NextResponse.json({
                    success: true,
                    count: mappedBatches.length,
                    data: mappedBatches,
                    source: 'external',
                    sourceUrl: externalBatchesApi,
                    ...(debugInfo ? { _debug: debugInfo } : {}),
                });
            } catch (extError: any) {
                console.error('External API fetch failed:', extError.message);
                // Fall back to internal DB if external API fails
                console.warn('Falling back to internal database...');
            }
        }

        // ===== INTERNAL DB MODE =====
        const { data: batches, error } = await supabaseAdmin
            .from('batches')
            .select('*')
            .eq('appId', appId)
            .neq('title', 'External Batch')
            .order('createdAt', { ascending: false });

        if (error) throw error;

        return NextResponse.json({
            success: true,
            count: batches?.length || 0,
            data: (batches || []).map((b: any) => ({ ...b, source: 'internal' })),
            source: 'internal',
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

// POST: Create a new batch (always in our internal DB)
export async function POST(request: Request) {
    try {
        const body = await request.json();

        if (!body.appId || !body.title) {
            return NextResponse.json({ success: false, error: 'appId and title are required' }, { status: 400 });
        }

        const { data: newBatch, error } = await supabaseAdmin
            .from('batches')
            .insert({
                appId: body.appId,
                title: body.title,
                description: body.description || '',
                instructor: body.instructor || '',
                price: body.price || '0',
                status: body.status || 'DRAFT',
                thumbnail: body.thumbnail || '',
                bannerImage: body.bannerImage || '',
            })
            .select()
            .single();

        if (error) throw error;

        return NextResponse.json({ success: true, data: newBatch }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
