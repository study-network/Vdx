const fs = require('fs');
const path = require('path');

const envFile = fs.readFileSync(path.join(__dirname, '.env.local'), 'utf-8');
const env = {};
envFile.split('\n').forEach(line => {
  const [key, ...vals] = line.trim().split('=');
  if (key && !key.startsWith('#')) env[key] = vals.join('=');
});

const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

const SW_APP_ID = '1e85504b-dedb-44c0-bd89-4f85287c965c';
const VERCEL_URL = 'https://vidya-x-application.vercel.app';

// Common headers from the user's curl — needed for sw.nextmate.site
const SW_HEADERS = {
  'accept': 'application/json',
  'accept-language': 'en-GB,en-US;q=0.9,en;q=0.8',
  'cache-control': 'no-cache',
  'pragma': 'no-cache',
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
};

// Updated config — subjects now calls sw.nextmate.site directly.
// The proxy auto-decrypts because isSelectionWay() returns true for this appId.
// batchesApi still goes through our aggregate endpoint for decryption + normalization.
const SW_API_CONFIG = {
  batchesApi: `${VERCEL_URL}/api/selection-way/aggregate`,
  myBatchesApi: `${VERCEL_URL}/api/selection-way/aggregate`,
  downloadsApi: '',
  routes: [
    {
      key: 'subjects',
      url: 'https://sw.nextmate.site/api/batch-contents?id={batch_id}',
      label: 'Batch Subjects & Content',
      method: 'GET',
      headers: SW_HEADERS,
      // isSwEncrypted: true  <-- not needed since isSelectionWay() check handles it by appId
    },
  ]
};

async function main() {
  console.log('Updating Selection Way apiConfig...');
  const { error } = await supabase
    .from('apps')
    .update({ apiConfig: SW_API_CONFIG })
    .eq('id', SW_APP_ID);

  if (error) {
    console.error('❌ Update failed:', error);
    return;
  }

  const { data } = await supabase
    .from('apps')
    .select('title, apiConfig')
    .eq('id', SW_APP_ID)
    .single();

  console.log('✅ Updated:', data.title);
  console.log('batchesApi:', data.apiConfig.batchesApi);
  console.log('Routes:');
  for (const r of data.apiConfig.routes) {
    console.log(`  [${r.key}] → ${r.url}`);
  }
}

main().catch(console.error);
