const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf8');
const supaUrl = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/)[1].replace(/['\x22]/g, '').trim();
const supaKey = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/)[1].replace(/['\x22]/g, '').trim();

async function testContentDetails() {
  const appRes = await fetch(`${supaUrl}/rest/v1/apps?id=eq.e8716e0c-290b-4865-b702-80e6e990c24b&select=apiConfig`, {
    headers: { 'apikey': supaKey, 'Authorization': 'Bearer ' + supaKey }
  });
  const data = await appRes.json();
  const config = data[0].apiConfig;
  const contentDetailsRoute = config.routes.find(r => r.key === 'contentDetails');
  
  console.log('contentDetailsRoute:', contentDetailsRoute);

  const url = contentDetailsRoute.url
    .replace('{content_id}', '15801')
    .replace('{batch_id}', '109');
    
  console.log('Fetching:', url);

  const res = await fetch(url, {
    method: contentDetailsRoute.method,
    headers: contentDetailsRoute.headers
  });
  
  const result = await res.json();
  console.log('Result:', JSON.stringify(result, null, 2));
}

testContentDetails().catch(console.error);
