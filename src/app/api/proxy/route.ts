import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { decryptData } from '@/lib/decrypt';
import { getUpstreamBaseUrl } from '@/lib/upstream';

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const appId = sanitizeParam(searchParams.get('appId'));
        const routeKey = sanitizeParam(searchParams.get('routeKey'));

        if (!appId || !routeKey) {
            return NextResponse.json({ success: false, error: 'appId and routeKey are required' }, { status: 400 });
        }

        const { data: app, error: appError } = await supabaseAdmin
            .from('apps')
            .select('apiConfig')
            .eq('id', appId)
            .single();

        if (appError || !app?.apiConfig) {
            return NextResponse.json({ success: false, error: 'App not found or no API config' }, { status: 404 });
        }

        const routes = app.apiConfig.routes;
        if (!routes || !Array.isArray(routes)) {
            return NextResponse.json({ success: false, error: 'No routes configured' }, { status: 404 });
        }

        const route = routes.find((r: any) => r.key === routeKey);
        if (!route || !route.url) {
            return NextResponse.json({ success: false, error: `No route for key: ${routeKey}` }, { status: 404 });
        }

        let resolvedUrl = route.url;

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

        let fetchOptions: RequestInit = {
            method: route.method || 'GET',
            headers: { 'Accept': 'application/json' },
            signal: AbortSignal.timeout(15000),
        };

        if (route.method === 'POST') {
            fetchOptions.headers = { ...fetchOptions.headers, 'Content-Type': 'application/json' };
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

        const externalRes = await fetch(resolvedUrl, fetchOptions);
        if (!externalRes.ok) {
            return NextResponse.json({ success: false, error: `External API returned ${externalRes.status}` }, { status: 502 });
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

        return NextResponse.json({ success: true, data: extractedData, source: 'external', routeKey });
    });
}
