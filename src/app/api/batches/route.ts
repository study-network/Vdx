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

        const externalBatchesApi = app?.apiConfig?.batchesApi
            // Also check routes array (admin panel stores routes there)
            || app?.apiConfig?.routes?.find((r: any) =>
                r.key === 'batches' ||
                r.key === 'Batches List' ||
                r.key === 'batchesList' ||
                (r.key || '').toLowerCase().includes('batch')
            )?.url
            || '';

        if (externalBatchesApi && externalBatchesApi.trim() !== '') {
            // ===== EXTERNAL API MODE =====
            // Fetch ALL pages from the external API (most return 30 per page)
            try {
                let allBatches: any[] = [];
                let page = 1;
                const MAX_PAGES = 50; // Safety limit
                const baseApiUrl = externalBatchesApi.replace(/\?.*$/, ''); // strip existing query
                const existingParams = new URL(externalBatchesApi, 'https://dummy.com').searchParams;

                while (page <= MAX_PAGES) {
                    // Build URL with page param
                    const pageUrl = new URL(baseApiUrl, 'https://dummy.com');
                    existingParams.forEach((val, key) => pageUrl.searchParams.set(key, val));
                    pageUrl.searchParams.set('page', String(page));

                    const fetchUrl = baseApiUrl.startsWith('http')
                        ? `${baseApiUrl}?${pageUrl.searchParams.toString()}`
                        : externalBatchesApi; // fallback if URL is relative

                    console.log(`[batches] Fetching page ${page}: ${fetchUrl}`);

                    const externalRes = await fetch(fetchUrl, {
                        method: 'GET',
                        headers: { 'Accept': 'application/json' },
                        signal: AbortSignal.timeout(30000), // 30s timeout per page
                    });

                    if (!externalRes.ok) {
                        if (page === 1) throw new Error(`External API returned ${externalRes.status}`);
                        break; // Non-first page fail = we got what we could
                    }

                    let externalData = await externalRes.json();
                    externalData = await autoDecrypt(externalData);

                    // Extract array from response
                    let pageBatches: any[] = [];
                    if (Array.isArray(externalData)) {
                        pageBatches = externalData;
                    } else if (externalData.data && Array.isArray(externalData.data)) {
                        pageBatches = externalData.data;
                    } else if (externalData.results && Array.isArray(externalData.results)) {
                        pageBatches = externalData.results;
                    } else if (externalData.batches && Array.isArray(externalData.batches)) {
                        pageBatches = externalData.batches;
                    } else if (page === 1) {
                        pageBatches = [externalData];
                    }

                    if (pageBatches.length === 0) {
                        console.log(`[batches] Page ${page} empty — done. Total: ${allBatches.length}`);
                        break;
                    }

                    allBatches = allBatches.concat(pageBatches);
                    console.log(`[batches] Page ${page}: ${pageBatches.length} items. Running total: ${allBatches.length}`);

                    // If this page returned less than expected, assume it's the last
                    if (pageBatches.length < 25) {
                        console.log(`[batches] Last page (got ${pageBatches.length} < 25). Total: ${allBatches.length}`);
                        break;
                    }

                    page++;
                }

                const normalizedBatches = allBatches;
                console.log(`[batches] Total fetched across ${page} page(s): ${normalizedBatches.length}`);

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
                        instructor: batch.byName || batch.instructorName || batch.instructor || batch.teacher || batch.teacherName || batch.teacher_name || batch.facultyName || 'VidyaX',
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
