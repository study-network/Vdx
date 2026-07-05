// Allow Vercel edge caching for static PW batch data
// PW batches JSON is loaded once per cold start — safe to cache at edge
export const revalidate = 600; // Revalidate every 10 minutes
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { autoDecrypt } from '@/lib/decrypt';
import { securedHandler } from '@/lib/api-auth';
import pwBatchesData from '@/data/pw-batches.json';

// ── PW static batch list (10 080 batches, loaded once at module init) ─────────
const PW_APP_ID = '2bc0852a-9439-476d-80ef-6c1889e1f913';
const PW_ALL_BATCHES = pwBatchesData as Array<Record<string, any>>;
const PW_TOTAL = PW_ALL_BATCHES.length;
const PW_PAGE_SIZE = 20;

function matchesPWBatch(batch: Record<string, any>, terms: string[]): boolean {
    for (let i = 0; i < terms.length; i++) {
        const t = terms[i];

        const name = batch.batchName;
        if (name && name.toLowerCase().includes(t)) continue;

        const by = batch.byName;
        if (by && by.toLowerCase().includes(t)) continue;

        const lang = batch.language;
        if (lang && lang.toLowerCase().includes(t)) continue;

        const classInfo = batch.class || batch.classInfo || batch.className;
        if (classInfo && classInfo.toLowerCase().includes(t)) continue;

        return false;
    }
    return true;
}

// GET: Fetch batches - either from our DB or proxied from an external API
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        try {
            const { searchParams } = new URL(request.url);
            const appId = searchParams.get('appId');
            const reqPage = searchParams.get('page');
            const reqSearch = searchParams.get('search');
            const reqLimit = searchParams.get('limit');

            if (!appId) {
                const { data: batches, error } = await supabaseAdmin
                    .from('batches')
                    .select('*')
                    .order('createdAt', { ascending: false });
                if (error) throw error;
                return NextResponse.json({ success: true, count: batches?.length || 0, data: batches });
            }

            // ── PW early-exit: serve from static JSON, no external API needed ──────
            if (appId === PW_APP_ID) {
                const page = Math.max(1, parseInt(reqPage ?? '1', 10) || 1);
                const search = reqSearch?.trim().toLowerCase() ?? '';
                // Support `limit=all` to return everything, or a custom number
                const isAll = reqLimit?.toLowerCase() === 'all';
                const limit = isAll ? Infinity : Math.max(1, parseInt(reqLimit ?? String(PW_PAGE_SIZE), 10) || PW_PAGE_SIZE);

                let filtered = PW_ALL_BATCHES;
                if (search) {
                    const terms = search.split(/\s+/).filter(t => t.trim().length > 0);
                    filtered = PW_ALL_BATCHES.filter((b) => matchesPWBatch(b, terms));
                }

                const total = filtered.length;
                const start = isAll ? 0 : (page - 1) * limit;
                const pageData = isAll ? filtered : filtered.slice(start, start + limit);

                const mapped = pageData.map((b) => ({
                    id: b.batchId ?? b._id,
                    title: b.batchName ?? 'Untitled',
                    description: b.byName ?? '',
                    instructor: b.byName ?? 'Physics Wallah',
                    price: String(b.batchPrice ?? 0),
                    status: 'LIVE',
                    bannerImage: b.batchImage ?? '',
                    appId: PW_APP_ID,
                    source: 'external',
                    externalId: b.batchId ?? b._id,
                    slug: '',
                    language: b.language ?? 'Hinglish',
                    classInfo: '',
                    startDate: b.startDate ?? '',
                    endDate: b.endDate ?? '',
                    feeType: 'FREE',
                    enrollmentCount: 0,
                    template: b.template ?? 'NORMAL',
                    isExternal: true,
                }));

                const effectiveLimit = isAll ? total : limit;
                return NextResponse.json({
                    success: true,
                    count: mapped.length,
                    data: mapped,
                    totalItems: total,
                    totalAll: PW_TOTAL,
                    pagination: {
                        page: isAll ? 1 : page,
                        limit: effectiveLimit,
                        total,
                        totalPages: isAll ? 1 : Math.ceil(total / limit),
                        hasMore: isAll ? false : page < Math.ceil(total / limit),
                    },
                    source: 'static',
                }, {
                    headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' },
                });
            }
            // ── End PW early-exit ─────────────────────────────────────────────────

            const { data: app, error: appError } = await supabaseAdmin
                .from('apps')
                .select('apiConfig')
                .eq('id', appId)
                .single();

            if (appError) {
                console.warn('Could not fetch app config, falling back to DB:', appError.message);
            }

            let externalBatchesApi = app?.apiConfig?.batchesApi || '';
            let routeConfig: any = null;

            const targetKey = (reqSearch && reqSearch.trim() !== '') ? 'searchBatches' : 'batches';

            let batchesRoute = app?.apiConfig?.routes?.find((r: any) =>
                r.key === targetKey
            );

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
                try {
                    let allBatches: any[] = [];
                    let page = reqPage ? parseInt(reqPage) : 1;
                    const maxPages = page; 
                    let totalItemsCount: number | null = null;
                    const baseApiUrl = externalBatchesApi.replace(/\?.*$/, ''); 
                    const existingParams = new URL(externalBatchesApi, 'https://dummy.com').searchParams;

                    while (page <= maxPages) {
                        const pageUrl = new URL(baseApiUrl, 'https://dummy.com');
                        existingParams.forEach((val, key) => pageUrl.searchParams.set(key, val));
                        pageUrl.searchParams.set('page', String(page));
                        
                        if (reqSearch && reqSearch.trim() !== '') {
                            pageUrl.searchParams.set('name', reqSearch.trim());
                        }

                        const fetchUrl = baseApiUrl.startsWith('http')
                            ? `${baseApiUrl}?${pageUrl.searchParams.toString()}`
                            : externalBatchesApi; 

                        const fetchHeaders: any = { 'Accept': 'application/json' };
                        if (routeConfig && routeConfig.headers) {
                            for (const k of Object.keys(routeConfig.headers)) {
                                fetchHeaders[k] = routeConfig.headers[k];
                            }
                        }
                        // If batchesApi is self-referencing (calls our own Vercel deployment),
                        // we must pass the internal API key so securedHandler allows it through
                        const reqUrl = new URL(request.url);
                        const currentHost = request.headers.get('host') || reqUrl.host;
                        const isSelfRef = fetchUrl.includes('vidya-x-application.vercel.app') ||
                            fetchUrl.includes('backend.vidyax.site') ||
                            (currentHost && fetchUrl.includes(currentHost)) ||
                            fetchUrl.includes('localhost') ||
                            fetchUrl.includes('127.0.0.1');
                        if (isSelfRef && process.env.API_SECRET_KEY) {
                            fetchHeaders['x-api-key'] = process.env.API_SECRET_KEY;
                        }

                        const externalRes = await fetch(fetchUrl, {
                            method: 'GET',
                            headers: fetchHeaders,
                            signal: AbortSignal.timeout(25000),
                        });

                        if (!externalRes.ok) {
                            if (page === 1) throw new Error(`External API returned ${externalRes.status}`);
                            break;
                        }

                        let externalData = await externalRes.json();
                        externalData = await autoDecrypt(externalData);

                        if (page === (reqPage ? parseInt(reqPage) : 1)) {
                            if (externalData.total !== undefined) totalItemsCount = externalData.total;
                            else if (externalData.totalItems !== undefined) totalItemsCount = externalData.totalItems;
                            else if (externalData.count !== undefined) totalItemsCount = externalData.count;
                            else if (externalData.data && externalData.data.total) totalItemsCount = externalData.data.total;
                        }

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

                        if (pageBatches.length === 0) break;

                        allBatches = allBatches.concat(pageBatches);
                        if (pageBatches.length < 20 && !reqPage) break;
                        page++;
                    }

                    if (reqSearch && reqSearch.trim() !== '' && routeConfig?.key !== 'searchBatches') {
                        const terms = reqSearch.toLowerCase().split(/\s+/).filter(t => t.trim().length > 0);
                        allBatches = allBatches.filter((b: any) => {
                            for (let i = 0; i < terms.length; i++) {
                                const t = terms[i];

                                const title = b.batchName || b.batch_name || b.name || b.title || b.courseName;
                                if (title && String(title).toLowerCase().includes(t)) continue;

                                const instructor = b.byName || b.instructorName || b.instructor || b.teacher || b.teacherName || b.facultyName;
                                if (instructor && String(instructor).toLowerCase().includes(t)) continue;

                                const classInfo = b.class || b.classInfo || b.className;
                                if (classInfo && String(classInfo).toLowerCase().includes(t)) continue;

                                return false;
                            }
                            return true;
                        });
                    }

                    const mappedBatches = allBatches.map((batch: any, index: number) => {
                        // Already-normalized batches (e.g. from Selection Way aggregate) — pass through directly
                        if (batch.source === 'selectionway' || batch.source === 'internal') {
                            return {
                                ...batch,
                                appId: appId,
                                bannerImage: batch.bannerImage || batch.banner || '',
                            };
                        }
                        const imageUrl = batch.imageUrl || batch.bannerImageUrl || batch.previewImage || batch.bannerImage || batch.banner || batch.image || batch.thumbnail || batch.thumbnailUrl || batch.coverImage || batch.coverImageUrl || batch.imgUrl || batch.photo || batch.batchImage || batch.courseImage || batch.icon || batch.iconUrl || batch.batchIcon || batch.images?.banner || batch.images?.thumbnail || batch.media?.banner || batch.media?.image || '';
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

                    return NextResponse.json({
                        success: true,
                        count: mappedBatches.length,
                        data: mappedBatches,
                        totalItems: totalItemsCount !== null ? totalItemsCount : mappedBatches.length,
                        source: 'external',
                    }, {
                        headers: {
                            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
                        },
                    });
                } catch (extError: any) {
                    return NextResponse.json({
                        success: false,
                        error: `External API failed: ${extError.message}`,
                        source: 'external_error',
                    }, { status: 502 });
                }
            }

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
                },
            });
        } catch (error: any) {
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }
    });
}

// POST: Create a new batch (Admin only)
export async function POST(request: Request) {
    return securedHandler(request, async () => {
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
    }, { adminOnly: true });
}
