export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';
export const maxDuration = 30;
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { decryptData } from '@/lib/decrypt';
import { getUpstreamBaseUrl } from '@/lib/upstream';
import { createHash } from 'crypto';
import { decryptSelectionWayPayload } from '@/lib/selection-way-crypto';
import { getCachedAppConfig, setCachedAppConfig } from '@/lib/video-url-cache';

// Apps that use the course.nexttoppers.com / test.nexttoppers.com API platform
// Both Next Toppers and Mission Jeet share this same upstream API structure
const NEXTTOPPERS_PLATFORM_APPS = new Set([
    'e8716e0c-290b-4865-b702-80e6e990c24b', // Next Toppers
    '50673b36-e9ed-405c-aee0-0bcf6b2970af', // Mission Jeet
]);

// Hardcoded configs for essential video playback (Next Toppers + Mission Jeet)
const FALLBACK_APP_CONFIGS: Record<string, any> = {
    'e8716e0c-290b-4865-b702-80e6e990c24b': {
    "routes": [
        {
            "key": "videoDetails",
            "url": "https://course.nexttoppers.com/course/content-details?content_id={content_id}&course_id={batch_id}",
            "method": "GET",
            "headers": {
                "app_id": "1770981347",
                "origin": "https://deltastudy.site",
                "referer": "https://deltastudy.site/",
                "user_id": "682065",
                "version": "1",
                "platform": "3",
                "content-type": "application/json",
                "authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoyNjU4NDc0LCJhcHBfaWQiOiIxNzcwOTgxMzQ3IiwiZGV2aWNlX2lkIjoiYTdjN2JhNzYtNDBjMi00MDFiLTgxN2UtZDUxOWQxZjk3MjdiIiwicGxhdGZvcm0iOiIzIiwidXNlcl90eXBlIjoxLCJpYXQiOjE3NzkxOTM2NDUsImV4cCI6MTc4MTc4NTY0NX0.a4pbndxMe4OugijeqsJwTaF_d3vSYtA0YeNoOz8BBbc"
            }
        }
    ]
},
    '50673b36-e9ed-405c-aee0-0bcf6b2970af': {
    "routes": [
        {
            "key": "videoDetails",
            "url": "https://course.nexttoppers.com/course/content-details?content_id={content_id}&course_id={batch_id}",
            "method": "GET",
            "headers": {
                "app_id": "1772100600",
                "origin": "https://deltastudy.site",
                "referer": "https://deltastudy.site/",
                "user_id": "3186295",
                "version": "1",
                "platform": "3",
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36",
                "content-type": "application/json",
                "authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjozMjQ1MDMzLCJhcHBfaWQiOiIxNzcyMTAwNjAwIiwiZGV2aWNlX2lkIjoiMmRlNzg3M2YtZGE1Yy00NzVkLThhMTktNGM4NmE3MGIwNDljIiwicGxhdGZvcm0iOiIzIiwidXNlcl90eXBlIjoxLCJpYXQiOjE3NzkzNjI0OTIsImV4cCI6MTc4MTk1NDQ5Mn0.uj_goOROjWL81WKJOmrKTBTL5cONbi5PfIgxMhXCpbU"
            }
        }
    ]
}
};
function proxyResponse(body: any, routeKey: string, init?: ResponseInit) {
    const res = NextResponse.json(body, init);
    if (body && body.success === true) {
        const cacheControl = (routeKey === 'subjects' || routeKey === 'chapters' || routeKey === 'chapterDetails')
            ? 'public, s-maxage=600, stale-while-revalidate=1200'
            : 'public, s-maxage=300, stale-while-revalidate=600';
        res.headers.set('Cache-Control', cacheControl);
    }
    return res;
}

function isNextToppersPlatform(appId: string): boolean {
    return NEXTTOPPERS_PLATFORM_APPS.has(appId);
}

const SELECTION_WAY_APP_ID = '1e85504b-dedb-44c0-bd89-4f85287c965c';
function isSelectionWay(appId: string): boolean {
    return appId === SELECTION_WAY_APP_ID;
}

// ── Cache helpers ──────────────────────────────────────
function makeCacheKey(appId: string, routeKey: string, params: URLSearchParams): string {
    const relevant: string[] = [];
    params.forEach((val, key) => {
        if (key !== 'appId' && key !== 'routeKey') relevant.push(`${key}=${val}`);
    });
    relevant.sort();
    const hash = createHash('md5').update(relevant.join('&')).digest('hex').substring(0, 12);
    return `proxy:${appId}:${routeKey}:${hash}`;
}

async function getCachedResponse(cacheKey: string): Promise<any | null> {
    try {
        const { data } = await supabaseAdmin
            .from('api_cache')
            .select('response, cached_at, ttl_seconds')
            .eq('cache_key', cacheKey)
            .maybeSingle();

        if (!data) return null;

        // Update hit count (fire and forget)
        void supabaseAdmin
            .from('api_cache')
            .update({ hit_count: (data as any).hit_count ? (data as any).hit_count + 1 : 1, last_hit_at: new Date().toISOString() })
            .eq('cache_key', cacheKey);

        return data.response;
    } catch {
        return null;
    }
}

async function setCachedResponse(cacheKey: string, endpoint: string, response: any): Promise<void> {
    try {
        await supabaseAdmin
            .from('api_cache')
            .upsert({
                cache_key: cacheKey,
                endpoint,
                response,
                cached_at: new Date().toISOString(),
                ttl_seconds: 300,
                hit_count: 0,
            }, { onConflict: 'cache_key' });
    } catch {
        // Cache write failure is non-critical
    }
}

function isValidJsonResponse(res: Response): boolean {
    const ct = res.headers.get('content-type') || '';
    return ct.includes('application/json');
}

// ── Main proxy handler ──────────────────────────────────
export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const appId = sanitizeParam(searchParams.get('appId'));
        const routeKey = sanitizeParam(searchParams.get('routeKey'));

        if (!appId || !routeKey) {
            return NextResponse.json({ success: false, error: 'appId and routeKey are required' }, { status: 400 });
        }

        const cacheKey = makeCacheKey(appId, routeKey, searchParams);
        // -- Selection Way early-exit: bypass Supabase route lookup --------------
        // SW subjects/chapters/chapterDetails all come from one encrypted API.
        // No apiConfig.routes needed in Supabase.
        if (isSelectionWay(appId) && (routeKey === 'subjects' || routeKey === 'chapters' || routeKey === 'chapterDetails' || routeKey === 'videoDetails')) {
            const batchId = sanitizeParam(searchParams.get('batch_id') || searchParams.get('batchId'));
            if (!batchId) {
                return NextResponse.json({ success: false, error: 'batch_id is required for Selection Way' }, { status: 400 });
            }

            let swCached = await getCachedResponse(cacheKey);
            if (swCached) {
                try {
                    let cachedStr = JSON.stringify(swCached);
                    if (cachedStr.includes('vidya-x-application.vercel.app')) {
                        const currentHost = new URL(request.url).host;
                        cachedStr = cachedStr.replace(/vidya-x-application\.vercel\.app/g, currentHost);
                        swCached = JSON.parse(cachedStr);
                    }
                } catch (e) {
                    // Fail-safe
                }
                return proxyResponse({ success: true, data: swCached, source: 'cache', routeKey }, routeKey);
            }

            try {
                const swRes = await fetch(`https://sw.nextmate.site/api/batch-contents?id=${encodeURIComponent(batchId)}`, {
                    headers: {
                        'accept': 'application/json',
                        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
                        'cache-control': 'no-cache',
                    },
                    signal: AbortSignal.timeout(20000),
                });

                if (!swRes.ok) throw new Error(`SW upstream returned ${swRes.status}`);

                const encryptedPayload = await swRes.json();
                const decryptedSW = decryptSelectionWayPayload(encryptedPayload);
                const allTopics: any[] = decryptedSW?.classes?.classes || [];

                const normalizeLecture = (lecture: any) => ({
                    id: lecture._id || lecture.classId,
                    name: lecture.title || lecture.description || 'Lecture',
                    title: lecture.title || lecture.description || 'Lecture',
                    topic: lecture.title || lecture.description || 'Lecture',
                    description: lecture.description || '',
                    teacherName: lecture.teacherName || lecture.teacher || '',
                    videoUrl: lecture.class_link || '',
                    class_link: lecture.class_link || '',
                    url: lecture.class_link || '',
                    hls: lecture.class_link || '',
                    duration: lecture.duration || 0,
                    startDate: lecture.startDate || '',
                    isLive: lecture.isLive ?? false,
                    isFree: lecture.isFree ?? false,
                    mp4Recordings: (lecture.mp4Recordings || []).map((r: any) => ({
                        url: r.url, quality: r.quality, size: r.size,
                    })),
                    pdfs: (lecture.classPdf || []).map((pdf: any) => ({
                        name: pdf.name || 'Notes', url: pdf.url || '',
                    })),
                    classTest: (lecture.classTest || []).map((t: any) => ({
                        name: t.name || 'Test', seriesId: t.seriesId,
                    })),
                    source: 'selectionway',
                });

                let resultData: any;

                if (routeKey === 'subjects') {
                    resultData = allTopics.map((topic: any) => ({
                        id: topic.topicId,
                        name: topic.topicName,
                        title: topic.topicName,
                        subject: topic.topicName,
                        lectureCount: (topic.classes || []).length,
                        chapters: (topic.classes || []).map(normalizeLecture),
                    }));
                } else if (routeKey === 'chapters') {
                    const subjectId = sanitizeParam(searchParams.get('subject_id') || searchParams.get('subjectId'));
                    const topic = allTopics.find((t: any) => t.topicId === subjectId);
                    resultData = topic ? (topic.classes || []).map(normalizeLecture) : [];
                } else if (routeKey === 'chapterDetails') {
                    const chapterId = sanitizeParam(searchParams.get('chapter_id') || searchParams.get('chapterId'));
                    const contentType = sanitizeParam(searchParams.get('contentType')) || 'videos';
                    let foundLecture: any = null;
                    for (const topic of allTopics) {
                        foundLecture = (topic.classes || []).find((l: any) =>
                            l._id === chapterId || l.classId === chapterId
                        );
                        if (foundLecture) break;
                    }
                    if (!foundLecture) {
                        resultData = [];
                    } else if (contentType === 'notes') {
                        resultData = (foundLecture.classPdf || []).map((pdf: any) => ({
                            id: pdf.url, topic: pdf.name || 'Notes', title: pdf.name || 'Notes',
                            url: pdf.url, pdfUrl: pdf.url, type: 'notes', source: 'selectionway',
                        }));
                    } else {
                        resultData = [normalizeLecture(foundLecture)];
                    }
                } else {
                    // videoDetails — called by VideoService.resolveVideo() for lecture playback
                    // Flutter sends: content_id = lecture._id, batch_id = batchId
                    const contentId = sanitizeParam(
                        searchParams.get('content_id') || searchParams.get('contentId') ||
                        searchParams.get('chapter_id') || searchParams.get('chapterId')
                    );
                    let foundLecture: any = null;
                    for (const topic of allTopics) {
                        foundLecture = (topic.classes || []).find((l: any) =>
                            l._id === contentId || l.classId === contentId
                        );
                        if (foundLecture) break;
                    }
                    if (!foundLecture) {
                        return NextResponse.json({ success: false, error: `Lecture ${contentId} not found in batch` }, { status: 404 });
                    }

                    // Pick best available HLS URL
                    // class_link is the primary HLS stream; fall back to highest-quality mp4
                    let rawHlsUrl: string = foundLecture.class_link || '';
                    const dashUrl = '';

                    // If class_link is empty, use mp4Recordings as direct HLS fallback
                    if (!rawHlsUrl && foundLecture.mp4Recordings?.length) {
                        const recs: any[] = foundLecture.mp4Recordings;
                        // Pick highest quality (largest size or last entry)
                        const best = recs[recs.length - 1];
                        rawHlsUrl = best?.url || '';
                    }

                    if (!rawHlsUrl) {
                        return NextResponse.json({ success: false, error: 'No playable URL for this lecture' }, { status: 404 });
                    }

                    // Route the m3u8 through our server-side SW proxy to bypass
                    // hranker.com CDN hotlink protection (requires SW Referer header).
                    // The sw-proxy fetches with proper headers and rewrites segment URLs.
                    const reqOrigin = new URL(request.url).origin;
                    const apiKey = process.env.API_SECRET_KEY || '';
                    const proxiedHlsUrl = `${reqOrigin}/api/sw-proxy?url=${encodeURIComponent(rawHlsUrl)}&key=${encodeURIComponent(apiKey)}`;

                    // Return in the exact format VideoService._parseResponse() expects:
                    // data.hls.url → proxied m3u8,  data.dash.url → empty
                    resultData = {
                        hls: { url: proxiedHlsUrl },
                        dash: { url: dashUrl },
                        source: 'selectionway',
                        rawHlsUrl,
                        lectureTitle: foundLecture.title || foundLecture.description || '',
                        isLive: foundLecture.isLive ?? false,
                        pdfs: (foundLecture.classPdf || []).map((pdf: any) => ({
                            name: pdf.name || 'Notes', url: pdf.url || '',
                        })),
                    };
                }

                void setCachedResponse(cacheKey, `sw:batch-contents:${batchId}`, resultData);
                return proxyResponse({ success: true, data: resultData, source: 'external', routeKey }, routeKey);

            } catch (swErr: any) {
                console.error('[proxy] SW early-exit failed:', swErr.message);
                const cached = await getCachedResponse(cacheKey);
                if (cached) return proxyResponse({ success: true, data: cached, source: 'cache', routeKey }, routeKey);
                return NextResponse.json({ success: false, error: `SW fetch failed: ${swErr.message}` }, { status: 502 });
            }
        }


        // Use in-memory cache for app apiConfig to avoid Supabase query on every call
        let apiConfig = getCachedAppConfig(appId);
        if (!apiConfig) {
            const { data: app, error: appError } = await supabaseAdmin
                .from('apps')
                .select('apiConfig')
                .eq('id', appId)
                .abortSignal(AbortSignal.timeout(5000))
                .maybeSingle();

            if (appError || !app?.apiConfig) {
                return NextResponse.json({ success: false, error: 'App not found or no API config' }, { status: 404 });
            }
            apiConfig = app.apiConfig;
            setCachedAppConfig(appId, apiConfig);
        }

        const routes = apiConfig.routes;
        if (!routes || !Array.isArray(routes)) {
            return NextResponse.json({ success: false, error: 'No routes configured' }, { status: 404 });
        }

        const route = routes.find((r: any) => r.key === routeKey);
        if (!route || !route.url) {
            return NextResponse.json({ success: false, error: `No route for key: ${routeKey}` }, { status: 404 });
        }

        let resolvedUrl = route.url;

        if (resolvedUrl === 'mock://empty-array') {
            return proxyResponse({ success: true, data: [], source: 'mock', routeKey }, routeKey);
        }

        // Auto-rewrite old upstream URLs to the currently configured one
        const currentUpstream = await getUpstreamBaseUrl();
        const OLD_UPSTREAMS = [
            'https://apiserverpro.vercel.app/api',
            'https://apiserverpro.vercel.app',
            'http://apiserverpro.vercel.app/api',
        ];
        for (const oldUrl of OLD_UPSTREAMS) {
            if (resolvedUrl.startsWith(oldUrl)) {
                resolvedUrl = resolvedUrl.replace(oldUrl, currentUpstream);
                break;
            }
        }

        // Next Toppers platform special ID mapping (UUID → numeric)
        if (isNextToppersPlatform(appId)) {
            const batchId = searchParams.get('batch_id') || searchParams.get('BatchId');
            if (batchId && batchId.startsWith('00000000-0000-0000-0000-')) {
                const numericId = parseInt(batchId.split('-').pop() || '0', 10).toString();
                searchParams.set('batch_id', numericId);
                searchParams.set('BatchId', numericId);
            }
        }

        const placeholderRegex = /\{(\w+)\}/g;
        let match;
        while ((match = placeholderRegex.exec(route.url)) !== null) {
            const paramName = match[1];
            const paramValue = sanitizeParam(searchParams.get(paramName));
            if (paramValue) {
                resolvedUrl = resolvedUrl.replace(`{${paramName}}`, encodeURIComponent(paramValue));
            } else {
                return NextResponse.json({ success: false, error: `Missing required parameter: ${paramName}` }, { status: 400 });
            }
        }

        // Normalize headers
        const normalizedHeaders = new Headers();
        normalizedHeaders.set('Accept', 'application/json');
        if (route.headers) {
            for (const [key, value] of Object.entries(route.headers)) {
                normalizedHeaders.set(key, value as string);
            }
        }

        // Inject internal API key for self-referencing routes (e.g. Selection Way)
        if (route.isSelfRef && process.env.API_SECRET_KEY) {
            normalizedHeaders.set('x-api-key', process.env.API_SECRET_KEY);
        }

        let fetchOptions: RequestInit = {
            method: route.method || 'GET',
            headers: normalizedHeaders,
            signal: AbortSignal.timeout(15000),
        };

        if (route.method === 'POST') {
            normalizedHeaders.set('Content-Type', 'application/json');
            if (route.payloadTemplate) {
                let resolvedPayload = route.payloadTemplate;
                const payloadRegex = /\{(\w+)\}/g;
                let payloadMatch;
                while ((payloadMatch = payloadRegex.exec(route.payloadTemplate)) !== null) {
                    const paramName = payloadMatch[1];
                    const paramValue = sanitizeParam(searchParams.get(paramName)) || '';
                    resolvedPayload = resolvedPayload.replace(`{${paramName}}`, paramValue);
                }
                fetchOptions.body = resolvedPayload;
            } else {
                const bodyParams: Record<string, string> = {};
                searchParams.forEach((val, key) => {
                    if (key !== 'appId' && key !== 'routeKey') {
                        bodyParams[key] = sanitizeParam(val);
                    }
                });
                fetchOptions.body = JSON.stringify(bodyParams);
            }
        }

        // ── Try fetching from upstream ──
        try {
            const externalRes = await fetch(resolvedUrl, fetchOptions);

            // Check if response is valid JSON (promo detection)
            if (!isValidJsonResponse(externalRes)) {
                console.warn(`[proxy] Non-JSON response from ${resolvedUrl} — likely promo. Serving cache.`);
                const cached = await getCachedResponse(cacheKey);
                if (cached) {
                    return proxyResponse({ success: true, data: cached, source: 'cache', reason: 'promo_detected', routeKey }, routeKey);
                }
                return NextResponse.json({ success: false, error: 'Upstream returned non-JSON (promo detected) and no cache available' }, { status: 502 });
            }

            if (!externalRes.ok) {
                console.warn(`[proxy] Upstream returned ${externalRes.status} — serving cache.`);
                const cached = await getCachedResponse(cacheKey);
                if (cached) {
                    return proxyResponse({ success: true, data: cached, source: 'cache', reason: 'upstream_error', routeKey }, routeKey);
                }
                const errorText = await externalRes.text();
                const response: any = {
                    success: false, 
                    error: `External API returned ${externalRes.status}`, 
                };

                // Log the error securely on the server-side, never expose to client
                console.error('[proxy] External API Error:', {
                    status: externalRes.status,
                    url: resolvedUrl,
                    body: fetchOptions.body,
                    headers: fetchOptions.headers,
                    errorText: errorText.substring(0, 1000)
                });

                return NextResponse.json(response, { status: 502 });
            }

            let externalData = await externalRes.json();

            if (route.isEncrypted) {
                const encryptedText = externalData.encrypted || externalData.data || externalData;
                if (typeof encryptedText === "string") {
                    externalData = await decryptData(encryptedText);
                } else {
                    return NextResponse.json({ success: false, error: 'Encrypted data format error' }, { status: 400 });
                }
            }

            const responseKey = route.responseKey || 'data';
            let extractedData: any;
            if (Array.isArray(externalData)) extractedData = externalData;
            else if (externalData[responseKey]) extractedData = externalData[responseKey];
            else if (externalData.data) extractedData = externalData.data;
            else if (externalData.results) extractedData = externalData.results;
            else extractedData = externalData;

            // Map entity_id to id for Next Toppers Subjects
            if (isNextToppersPlatform(appId) && routeKey === 'subjects' && Array.isArray(extractedData)) {
                extractedData = extractedData.map(item => {
                    let lectureCount = 0;
                    if (item.data && item.data.content_counts && item.data.content_counts.video) {
                        lectureCount = (item.data.content_counts.video.free || 0) + (item.data.content_counts.video.paid || 0);
                    }
                    return {
                        ...item,
                        id: item.entity_id || item.id,
                        subject: item.title || item.subject,
                        name: item.title || item.name,
                        lectureCount: lectureCount
                    };
                });
            }

            // Map entity_id to id for Next Toppers Chapters
            if (isNextToppersPlatform(appId) && routeKey === 'chapters' && Array.isArray(extractedData)) {
                const hasFiles = extractedData.some(item => item.type === 'file' || item.type === 'video' || item.type === 'pdf' || item.type === 'test');
                const hasFolders = extractedData.some(item => item.type === 'folder');
                
                if (hasFiles && !hasFolders) {
                    // Next Toppers sometimes puts files directly under subjects instead of chapters.
                    // If no chapters exist, create a fake "All Content" chapter that proxies back to the subject ID.
                    extractedData = [{
                        id: searchParams.get('subject_id') || '0',
                        name: 'All Content',
                        subject: 'All Content',
                        lectureCount: extractedData.length
                    }];
                } else {
                    extractedData = extractedData.filter(item => item.type === 'folder').map(item => {
                        let lectureCount = 0;
                        if (item.data && item.data.content_counts && item.data.content_counts.video) {
                            lectureCount = (item.data.content_counts.video.free || 0) + (item.data.content_counts.video.paid || 0);
                        }
                        return {
                            ...item,
                            id: item.entity_id || item.id,
                            subject: item.title || item.subject,
                            name: item.title || item.name,
                            lectureCount: lectureCount
                        };
                    });
                }
            }

            // Handle Next Toppers chapter details (filtering & mapping videos, notes, dpp)
            if (isNextToppersPlatform(appId) && routeKey === 'chapterDetails' && Array.isArray(extractedData)) {
                const contentType = searchParams.get('contentType');

                // Helper: fetch all items inside a given NT folder_id
                const fetchFolderContents = async (folderId: string | number): Promise<any[]> => {
                    try {
                        const batchId = searchParams.get('batch_id') || searchParams.get('batchId') || '';
                        const res = await fetch(route.url, {
                            method: route.method,
                            headers: normalizedHeaders,
                            body: JSON.stringify({ course_id: batchId, folder_id: folderId, page: '1', limit: '1000', keyword: '', parent_course_id: '0', is_free: '' })
                        });
                        const data = await res.json();
                        return data.data || [];
                    } catch { return []; }
                };

                const findContentFolder = (folders: any[], type: string | null) => {
                    if (type === 'videos') return folders.find((f: any) => /lecture|video/i.test(f.title));
                    if (type === 'notes') return folders.find((f: any) => /note|pdf|revision/i.test(f.title));
                    if (type === 'dpp') return folders.find((f: any) => /dpp|wpp|test|practice/i.test(f.title));
                    if (type === 'modules') return folders.find((f: any) => /module|acp|book/i.test(f.title));
                    return null;
                };

                const topFolders = extractedData.filter((item: any) => item.type === 'folder');
                if (topFolders.length > 0) {
                    const directMatch = findContentFolder(topFolders, contentType);
                    if (directMatch) {
                        // Simple case: chapter has named Lectures/Notes/DPP sub-folders
                        extractedData = await fetchFolderContents(directMatch.entity_id);
                    } else {
                        // Complex case: NT 3-level nesting (Subject > Chapter > Topic > Lecture)
                        // Sub-folders are topic names (e.g. "Demand", "Consumer Equilibrium")
                        // Aggregate files from ALL topic sub-folders
                        // Parallelize folder traversal instead of sequential loop
                        const folderResults = await Promise.allSettled(
                            topFolders.map(async (folder: any) => {
                                const folderItems = await fetchFolderContents(folder.entity_id);
                                const subFolders = folderItems.filter((i: any) => i.type === 'folder');
                                const directFiles = folderItems.filter((i: any) => i.type !== 'folder');
                                const items: any[] = [];
                                if (subFolders.length > 0) {
                                    const innerMatch = findContentFolder(subFolders, contentType);
                                    if (innerMatch) {
                                        const innerItems = await fetchFolderContents(innerMatch.entity_id);
                                        items.push(...innerItems.map((i: any) => ({ ...i, _chapterName: folder.title })));
                                    } else {
                                        items.push(...directFiles.map((i: any) => ({ ...i, _chapterName: folder.title })));
                                        const sfResults = await Promise.allSettled(
                                            subFolders.map(async (sf: any) => {
                                                const sfItems = await fetchFolderContents(sf.entity_id);
                                                return sfItems.filter((i: any) => i.type !== 'folder')
                                                    .map((i: any) => ({ ...i, _chapterName: folder.title + ' › ' + sf.title }));
                                            })
                                        );
                                        for (const r of sfResults) {
                                            if (r.status === 'fulfilled') items.push(...r.value);
                                        }
                                    }
                                } else {
                                    items.push(...directFiles.map((i: any) => ({ ...i, _chapterName: folder.title })));
                                }
                                return items;
                            })
                        );
                        const allItems: any[] = [];
                        for (const r of folderResults) {
                            if (r.status === 'fulfilled') allItems.push(...r.value);
                        }
                        extractedData = allItems;
                    }
                }

                extractedData = extractedData.filter((item: any) => {
                    if (item.type === 'folder') return false;
                    if (!item.data) return false;
                    const fileType = item.data.file_type || item.data.content_type;
                    if (contentType === 'videos') return fileType === 2 || item.type === 'video';
                    if (contentType === 'notes') return fileType === 1 || item.type === 'pdf';
                    if (contentType === 'dpp') return fileType === 3 || item.type === 'test';
                    if (contentType === 'modules') return fileType === 1 || item.type === 'pdf';
                    return true;
                }).map((item: any) => {
                    let url = item.data.file_url || '';
                    if (item.data.download_urls && typeof item.data.download_urls === 'string') {
                        try {
                            const urls = JSON.parse(item.data.download_urls);
                            if (Array.isArray(urls) && urls.length > 0) url = urls[urls.length - 1].url;
                        } catch(e) {}
                    }
                    const chapterPrefix = item._chapterName ? item._chapterName + ' › ' : '';
                    const rawTopic = item.title || item.name || item.topic || '';
                    return {
                        ...item,
                        id: item.entity_id || item.id,
                        topic: chapterPrefix + rawTopic,
                        url: url,
                        fileUrl: url,
                        type: contentType === 'videos' ? 'lecture' : contentType === 'notes' ? 'notes' : contentType === 'modules' ? 'modules' : 'dpp'
                    };
                });
            }

            // ── Selection Way: all content comes from one encrypted batch-contents API ──
            // subjects  → list of topics (each with embedded lectures)
            // chapters  → lectures for a given topicId (subject_id param)
            // chapterDetails / videos → single lecture's video + PDF data
            if (isSelectionWay(appId) && (routeKey === 'subjects' || routeKey === 'chapters' || routeKey === 'chapterDetails')) {
                try {
                    const decryptedSW = decryptSelectionWayPayload(externalData);
                    const allTopics: any[] = decryptedSW?.classes?.classes || [];

                    const normalizeLecture = (lecture: any) => ({
                        id: lecture._id || lecture.classId,
                        name: lecture.title || lecture.description || 'Lecture',
                        title: lecture.title || lecture.description || 'Lecture',
                        topic: lecture.title || lecture.description || 'Lecture',
                        description: lecture.description || '',
                        teacherName: lecture.teacherName || lecture.teacher || '',
                        videoUrl: lecture.class_link || '',
                        class_link: lecture.class_link || '',
                        url: lecture.class_link || '',
                        hls: lecture.class_link || '',
                        duration: lecture.duration || 0,
                        startDate: lecture.startDate || '',
                        isLive: lecture.isLive ?? false,
                        isFree: lecture.isFree ?? false,
                        mp4Recordings: (lecture.mp4Recordings || []).map((r: any) => ({
                            url: r.url,
                            quality: r.quality,
                            size: r.size,
                        })),
                        pdfs: (lecture.classPdf || []).map((pdf: any) => ({
                            name: pdf.name || 'Notes',
                            url: pdf.url || '',
                        })),
                        classTest: (lecture.classTest || []).map((t: any) => ({
                            name: t.name || 'Test',
                            seriesId: t.seriesId,
                        })),
                        source: 'selectionway',
                    });

                    if (routeKey === 'subjects') {
                        // Return topics as subjects, each with embedded chapters (lectures)
                        extractedData = allTopics.map((topic: any) => ({
                            id: topic.topicId,
                            name: topic.topicName,
                            title: topic.topicName,
                            subject: topic.topicName,
                            lectureCount: (topic.classes || []).length,
                            chapters: (topic.classes || []).map(normalizeLecture),
                        }));

                    } else if (routeKey === 'chapters') {
                        // subject_id = topicId — return its lectures as "chapters"
                        const subjectId = sanitizeParam(searchParams.get('subject_id') || searchParams.get('subjectId'));
                        const topic = allTopics.find((t: any) => t.topicId === subjectId);
                        extractedData = topic ? (topic.classes || []).map(normalizeLecture) : [];

                    } else if (routeKey === 'chapterDetails') {
                        // chapter_id = lecture _id — return single lecture's video + notes
                        const chapterId = sanitizeParam(searchParams.get('chapter_id') || searchParams.get('chapterId'));
                        const contentType = sanitizeParam(searchParams.get('contentType')) || 'videos';
                        let foundLecture: any = null;
                        for (const topic of allTopics) {
                            foundLecture = (topic.classes || []).find((l: any) =>
                                l._id === chapterId || l.classId === chapterId
                            );
                            if (foundLecture) break;
                        }

                        if (!foundLecture) {
                            extractedData = [];
                        } else if (contentType === 'notes') {
                            extractedData = (foundLecture.classPdf || []).map((pdf: any) => ({
                                id: pdf.url,
                                topic: pdf.name || 'Notes',
                                title: pdf.name || 'Notes',
                                url: pdf.url,
                                pdfUrl: pdf.url,
                                type: 'notes',
                                source: 'selectionway',
                            }));
                        } else {
                            // videos (default) — return the lecture itself as a single-item list
                            extractedData = [normalizeLecture(foundLecture)];
                        }
                    }
                } catch (swDecryptError: any) {
                    console.error('[proxy] SW decryption failed:', swDecryptError.message);
                    return NextResponse.json({ success: false, error: 'Failed to decrypt SW batch contents' }, { status: 502 });
                }
            }

            // Handle Next Toppers video details mapping
            if (isNextToppersPlatform(appId) && routeKey === 'videoDetails' && extractedData) {
                // iownprince5 worker wraps data in decryptedData: { file_url, is_drm, ... }
                // course.nexttoppers.com direct API puts data flat at root level
                const innerData = extractedData.decryptedData || extractedData;
                const fileUrl = innerData.file_url || innerData.url || extractedData.file_url || extractedData.url || '';
                const isDrm = (innerData.is_drm === 1) || (extractedData.is_drm === 1);

                if (!fileUrl) {
                    console.error('[proxy] NT videoDetails: no file_url found in response', JSON.stringify(extractedData).substring(0, 500));
                    return NextResponse.json({ success: false, error: 'No video URL in NT content response' }, { status: 502 });
                }

                // Proxy the CloudFront/CDN URL through our server to bypass hotlink protection
                // CloudFront URLs require proper Referer/Origin headers that ExoPlayer cannot set natively
                const reqOrigin = new URL(request.url).origin;
                const apiKey = process.env.API_SECRET_KEY || '';
                const proxiedHlsUrl = fileUrl.includes('cloudfront.net') || fileUrl.includes('m3u8')
                    ? `${reqOrigin}/api/nt-proxy?url=${encodeURIComponent(fileUrl)}&key=${encodeURIComponent(apiKey)}`
                    : fileUrl;

                // Construct format expected by Flutter VideoService._parseResponse():
                // data.hls.url → HLS m3u8,  data.dash.url → empty for non-DRM
                extractedData = {
                    hls: { url: proxiedHlsUrl },
                    dash: { url: isDrm ? proxiedHlsUrl : '', drmDetails: { keys: [] } },
                    // Raw fields for debugging and fallback
                    file_url: fileUrl,
                    title: innerData.title || extractedData.title || '',
                    duration: innerData.duration || extractedData.duration || '0',
                    file_type: innerData.file_type || extractedData.file_type || 2,
                };
            }

            // Handle Next Toppers contentDetails (notes/PDF)
            // iownprince5 worker wraps PDF data in decryptedData: { file_url, file_type: 1, ... }
            if (isNextToppersPlatform(appId) && routeKey === 'contentDetails' && extractedData) {
                // Same nested format as videoDetails — decryptedData is the actual payload
                const innerData = extractedData.decryptedData || extractedData;
                const fileUrl = innerData.file_url || innerData.url || extractedData.file_url || extractedData.url || '';

                if (!fileUrl) {
                    console.error('[proxy] NT contentDetails: no file_url found in response', JSON.stringify(extractedData).substring(0, 500));
                    return NextResponse.json({ success: false, error: 'No PDF URL in NT content response' }, { status: 502 });
                }

                extractedData = {
                    // Normalize for Flutter PDF viewer
                    pdfUrl: fileUrl,
                    url: fileUrl,
                    file_url: fileUrl,
                    title: innerData.title || extractedData.title || '',
                    file_type: innerData.file_type || extractedData.file_type || 1,
                    duration: innerData.duration || '0',
                };
            }

            // ── Cache the successful response (fire and forget) ──
            setCachedResponse(cacheKey, resolvedUrl, extractedData);

            return proxyResponse({ success: true, data: extractedData, source: 'external', routeKey }, routeKey);

        } catch (fetchError: any) {
            // ── Upstream failed — try cache fallback ──
            console.error(`[proxy] Upstream fetch failed: ${fetchError.message}. Attempting cache fallback.`);
            const cached = await getCachedResponse(cacheKey);
            if (cached) {
                return proxyResponse({ success: true, data: cached, source: 'cache', reason: 'upstream_down', routeKey }, routeKey);
            }
            return NextResponse.json({ success: false, error: `Upstream failed: ${fetchError.message}` }, { status: 502 });
        }
    }, { requireVxToken: true });
}
