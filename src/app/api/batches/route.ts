export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { autoDecrypt } from '@/lib/decrypt';

// GET: Fetch batches - either from our DB or proxied from an external API
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const appId = searchParams.get('appId');
        const reqPage = searchParams.get('page');
        const reqSearch = searchParams.get('search');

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

        let externalBatchesApi = app?.apiConfig?.batchesApi || '';
        let routeConfig: any = null;

        const targetKey = (reqSearch && reqSearch.trim() !== '') ? 'searchBatches' : 'batches';

        let batchesRoute = app?.apiConfig?.routes?.find((r: any) =>
            r.key === targetKey
        );

        // Fallback if searchBatches is not found
        if (!batchesRoute) {
            batchesRoute = app?.apiConfig?.routes?.find((r: any) =>
                r.key === 'batches' ||
                r.key === 'Batches List' ||
                r.key === 'batchesList' ||
                r.key === 'batchList' ||
                r.key === 'allBatches'
            );
        }

        if (batchesRoute) {
            routeConfig = batchesRoute;
            if (!externalBatchesApi || targetKey === 'searchBatches') {
                externalBatchesApi = batchesRoute.url;
            }
        }

        if (externalBatchesApi && externalBatchesApi.trim() !== '') {
            // ===== EXTERNAL API MODE =====
            // Fetch ALL pages from the external API or just the requested page
            try {
                let allBatches: any[] = [];
                let page = reqPage ? parseInt(reqPage) : 1;
                const maxPages = page; // Always fetch exactly one page — app handles pagination
                let totalItemsCount: number | null = null;
                const baseApiUrl = externalBatchesApi.replace(/\?.*$/, ''); // strip existing query
                const existingParams = new URL(externalBatchesApi, 'https://dummy.com').searchParams;

                while (page <= maxPages) {
                    // Build URL with page param
                    const pageUrl = new URL(baseApiUrl, 'https://dummy.com');
                    existingParams.forEach((val, key) => pageUrl.searchParams.set(key, val));
                    pageUrl.searchParams.set('page', String(page));
                    
                    if (reqSearch && reqSearch.trim() !== '') {
                        // For PW API it uses 'name' param for searching
                        pageUrl.searchParams.set('name', reqSearch.trim());
                    }

                    const fetchUrl = baseApiUrl.startsWith('http')
                        ? `${baseApiUrl}?${pageUrl.searchParams.toString()}`
                        : externalBatchesApi; // fallback if URL is relative

                    console.log(`[batches] Fetching page ${page}: ${fetchUrl}`);

                    const fetchHeaders: any = { 'Accept': 'application/json' };
                    if (routeConfig && routeConfig.headers) {
                        for (const k of Object.keys(routeConfig.headers)) {
                            fetchHeaders[k] = routeConfig.headers[k];
                        }
                    }

                    const externalRes = await fetch(fetchUrl, {
                        method: 'GET',
                        headers: fetchHeaders,
                        signal: AbortSignal.timeout(25000), // 25s timeout per page
                    });

                    if (!externalRes.ok) {
                        if (page === 1) throw new Error(`External API returned ${externalRes.status}`);
                        break; // Non-first page fail = we got what we could
                    }

                    let externalData = await externalRes.json();
                    externalData = await autoDecrypt(externalData);

                    if (page === (reqPage ? parseInt(reqPage) : 1)) {
                        if (externalData.total !== undefined) totalItemsCount = externalData.total;
                        else if (externalData.totalItems !== undefined) totalItemsCount = externalData.totalItems;
                        else if (externalData.count !== undefined) totalItemsCount = externalData.count;
                        else if (externalData.data && externalData.data.total) totalItemsCount = externalData.data.total;
                    }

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
                    // PW returns 20 items per page
                    if (pageBatches.length < 20 && !reqPage) {
                        console.log(`[batches] Last page (got ${pageBatches.length} < 20). Total: ${allBatches.length}`);
                        break;
                    }

                    page++;
                }

                // If we didn't use an external search API, filter locally in the proxy
                if (reqSearch && reqSearch.trim() !== '' && routeConfig?.key !== 'searchBatches') {
                    const term = reqSearch.toLowerCase();
                    allBatches = allBatches.filter((b: any) => {
                        const title = (b.batchName || b.batch_name || b.name || b.title || b.courseName || '').toLowerCase();
                        const instructor = (b.byName || b.instructorName || b.instructor || b.teacher || b.teacherName || b.facultyName || '').toLowerCase();
                        return title.includes(term) || instructor.includes(term);
                    });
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
                        id: batch.batchId || batch._id || batch.id || batch.slug || `ext-${index}`,
                        title: batch.batchName || batch.batch_name || batch.name || batch.title || batch.courseName || 'Untitled',
                        description: batch.description || batch.desc || batch.details || '',
                        instructor: batch.byName || batch.instructorName || batch.instructor || batch.teacher || batch.teacherName || batch.teacher_name || batch.facultyName || 'VidyaX',
                        price: String(batch.feeAmount || batch.fee || batch.price || batch.batchPrice || batch.amount || batch.originalBatchPrice || '0'),
                        status: batch.status || (batch.isActive !== false ? 'LIVE' : 'DRAFT'),
                        bannerImage: imageUrl,
                        appId: appId,
                        source: 'external',
                        externalId: batch.batchId || batch._id || batch.id || '',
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
                    totalItems: totalItemsCount !== null ? totalItemsCount : mappedBatches.length,
                    source: 'external',
                    sourceUrl: externalBatchesApi,
                    ...(debugInfo ? { _debug: debugInfo } : {}),
                }, {
                    headers: {
                        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
                        'CDN-Cache-Control': 'no-store',
                        'Vercel-CDN-Cache-Control': 'no-store',
                    },
                });
            } catch (extError: any) {
                console.error('External API fetch failed:', extError.message);
                // Return error instead of silently falling back to internal DB
                return NextResponse.json({
                    success: false,
                    error: `External API failed: ${extError.message}`,
                    source: 'external_error',
                }, { status: 502 });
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
        }, {
            headers: {
                'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
                'CDN-Cache-Control': 'no-store',
                'Vercel-CDN-Cache-Control': 'no-store',
            },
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
