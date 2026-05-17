const fs = require('fs');

const ntConfig = {
  routes: [
    {
      key: 'videoDetails',
      url: 'https://course.nexttoppers.com/course/content-details?content_id={content_id}&course_id={batch_id}',
      method: 'GET',
      headers: {
        'app_id': '1770981347',
        'origin': 'https://nexttoppers.com',
        'referer': 'https://nexttoppers.com/',
        'user_id': '2097098',
        'version': '1',
        'platform': '3',
        'content-type': 'application/json',
        'authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoyMDk3MDk4LCJhcHBfaWQiOiIxNzcwOTgxMzQ3IiwiZGV2aWNlX2lkIjoiOWZhOGI0NDItYjc1Ny00ZGJjLWIxZmEtOTE0ZTY2ZDZlMjQ0IiwicGxhdGZvcm0iOiIzIiwidXNlcl90eXBlIjoxLCJpYXQiOjE3Nzc4NzQ0ODUsImV4cCI6MTc4MDQ2NjQ4NX0.GH_StRompCUz_0W8JShxGN5jVYasYHvwqCNcbDBoBas'
      }
    }
  ]
};

const mjConfig = {
  routes: [
    {
      key: 'videoDetails',
      url: 'https://course.nexttoppers.com/course/content-details?content_id={content_id}&course_id={batch_id}',
      method: 'GET',
      headers: {
        'app_id': '1772100600',
        'origin': 'https://deltastudy.site',
        'referer': 'https://deltastudy.site/',
        'user_id': '3186295',
        'version': '1',
        'platform': '3',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36',
        'content-type': 'application/json',
        'authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjozMjQ1MDMzLCJhcHBfaWQiOiIxNzcyMTAwNjAwIiwiZGV2aWNlX2lkIjoiNzZjYjlmMGYtNzQ0Ni00ZTJlLThmMjUtOGJmOTJjMTlhMzIzIiwicGxhdGZvcm0iOiIzIiwidXNlcl90eXBlIjoxLCJpYXQiOjE3NzgyMDg4NzQsImV4cCI6MTc4MDgwMDg3NH0.PYW_poPgm1rEUhf6U7x6TJ_2t4eDQgRTxpCms3X0iL8'
      }
    }
  ]
};

let content = fs.readFileSync('src/app/api/proxy/route.ts', 'utf8');

const fallbackConfigStr = `
// Temporary hardcoded configs to bypass Supabase egress limits for essential video playback
const FALLBACK_APP_CONFIGS: Record<string, any> = {
    'e8716e0c-290b-4865-b702-80e6e990c24b': ${JSON.stringify(ntConfig, null, 4)},
    '50673b36-e9ed-405c-aee0-0bcf6b2970af': ${JSON.stringify(mjConfig, null, 4)}
};
`;

content = content.replace('function isNextToppersPlatform', fallbackConfigStr + 'function isNextToppersPlatform');

const searchStr = `        const { data: app, error: appError } = await supabaseAdmin
            .from('apps')
            .select('apiConfig')
            .eq('id', appId)
            .maybeSingle();`;

const replaceStr = `        let appConfig: any = null;
        let appError: any = null;
        try {
            const { data, error } = await supabaseAdmin
                .from('apps')
                .select('apiConfig')
                .eq('id', appId)
                .abortSignal(AbortSignal.timeout(2000))
                .maybeSingle();
            appConfig = data?.apiConfig;
            appError = error;
        } catch (e) {
            console.warn('[proxy] Supabase query failed or timed out:', e);
            appError = e;
        }

        // Fallback to hardcoded config if Supabase fails (e.g. egress limit exceeded)
        if (!appConfig && FALLBACK_APP_CONFIGS[appId]) {
            console.log(\`[proxy] Using fallback config for \${appId}\`);
            appConfig = FALLBACK_APP_CONFIGS[appId];
        }`;

content = content.replace(searchStr, replaceStr);

const nextSearchStr = `        if (appError || !app?.apiConfig) {
            return NextResponse.json({ success: false, error: 'App not found or no API config' }, { status: 404 });
        }

        const routes = app.apiConfig.routes;`;

const nextReplaceStr = `        if (!appConfig) {
            return NextResponse.json({ success: false, error: 'App not found or no API config' }, { status: 404 });
        }

        const routes = appConfig.routes;`;

content = content.replace(nextSearchStr, nextReplaceStr);

fs.writeFileSync('src/app/api/proxy/route.ts', content);
