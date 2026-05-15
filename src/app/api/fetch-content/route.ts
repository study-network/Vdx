import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { securedHandler, sanitizeParam } from '@/lib/api-auth';
import { autoDecrypt } from '@/lib/decrypt';

/**
 * Unified Content Fetch API — Notes, DPP, Attachments via Logic Modules
 * 
 * Reads the app's Logic Module contentSteps and executes them.
 * 
 * Query: appId, type (notes/dpp/attachments), + dynamic params
 * Response: { success, data: { items: [...] } }
 */

async function fetchJson(url: string, method = 'GET', timeoutMs = 15000): Promise<any> {
    const res = await fetch(url, {
        method,
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Upstream ${res.status}: ${text.substring(0, 200)}`);
    }
    return res.json();
}

export async function GET(request: Request) {
    return securedHandler(request, async () => {
        const { searchParams } = new URL(request.url);
        const appId = sanitizeParam(searchParams.get('appId'));

        if (!appId) {
            return NextResponse.json({ success: false, error: 'appId is required' }, { status: 400 });
        }

        // 1. Get app's module
        const { data: app } = await supabaseAdmin
            .from('apps')
            .select('logicModuleId')
            .eq('id', appId)
            .maybeSingle();

        if (!app?.logicModuleId) {
            return NextResponse.json({ success: false, error: 'No logic module assigned' }, { status: 404 });
        }

        const { data: module } = await supabaseAdmin
            .from('logic_modules')
            .select('contentSteps')
            .eq('id', app.logicModuleId)
            .maybeSingle();

        const contentSteps = module?.contentSteps || [];
        if (contentSteps.length === 0) {
            return NextResponse.json({ success: false, error: 'Module has no content steps' }, { status: 400 });
        }

        // 2. Collect params
        const context: Record<string, string> = {};
        searchParams.forEach((value, key) => {
            if (key !== 'appId') {
                context[key] = sanitizeParam(value) || '';
            }
        });

        // 3. Find matching step
        const contentType = context.type || context.contentType || '';
        const step = contentSteps.find((s: any) =>
            s.id === contentType || s.id.includes(contentType)
        ) || contentSteps[0];

        console.log(`[fetch-content] App=${appId}, Step=${step.id}`);

        // 4. Execute step
        let stepUrl = step.url || '';
        const queryParts: string[] = [];
        for (const param of (step.params || [])) {
            const value = context[param] || '';
            if (value) {
                queryParts.push(`${encodeURIComponent(param)}=${encodeURIComponent(value)}`);
            }
        }
        if (queryParts.length > 0) {
            stepUrl += (stepUrl.includes('?') ? '&' : '?') + queryParts.join('&');
        }

        let response = await fetchJson(stepUrl, step.method || 'GET');
        if (step.isEncrypted) response = await autoDecrypt(response);

        const responseData = step.responseKey ? response[step.responseKey] : response;

        return NextResponse.json({
            success: true,
            data: {
                items: Array.isArray(responseData) ? responseData : responseData ? [responseData] : [],
            },
        });
    });
}
