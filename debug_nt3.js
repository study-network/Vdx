const fs = require('fs');
const env = fs.readFileSync('d:/VidyaX/website/.env.local', 'utf8');
const urlMatch = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/);
const keyMatch = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/);
const supaUrl = urlMatch[1].replace(/['"]/g, '').trim();
const supaKey = keyMatch[1].replace(/['"]/g, '').trim();

async function main() {
  // Get apiConfig
  const appRes = await fetch(`${supaUrl}/rest/v1/apps?id=eq.e8716e0c-290b-4865-b702-80e6e990c24b&select=apiConfig`, {
    headers: { 'apikey': supaKey, 'Authorization': 'Bearer ' + supaKey }
  });
  const appArr = await appRes.json();
  const app = appArr[0];
  const routes = app.apiConfig.routes;
  const subjectsRoute = routes.find(r => r.key === 'subjects');
  const chaptersRoute = routes.find(r => r.key === 'chapters');
  const chapterDetailsRoute = routes.find(r => r.key === 'chapterDetails');
  const headers = { ...(subjectsRoute.headers || {}), 'content-type': 'application/json' };

  // Get a real batch from selection_way batches (NT app batches)
  const batchRes = await fetch(`${supaUrl}/rest/v1/batches?app_id=eq.e8716e0c-290b-4865-b702-80e6e990c24b&select=id,name,externalId&limit=5`, {
    headers: { 'apikey': supaKey, 'Authorization': 'Bearer ' + supaKey }
  });
  const batchText = await batchRes.text();
  console.log('Batch response status:', batchRes.status);
  console.log('Batch response (first 500):', batchText.substring(0, 500));

  // Try a hardcoded numeric batch_id from the apiConfig payloadTemplate test
  // The NT API uses numeric course IDs. Let's try subjects directly.
  // First find a valid numeric course_id from the batchDetail route.
  // Use a known hardcoded ID for testing.
  
  // Let's try with batch_id from the proxy's UUID-to-numeric conversion:
  // "00000000-0000-0000-0000-NNNN" → NNNN
  // Let's check what batch IDs look like in the DB
  const batchRes2 = await fetch(`${supaUrl}/rest/v1/batches?select=id,name&limit=5`, {
    headers: { 'apikey': supaKey, 'Authorization': 'Bearer ' + supaKey }
  });
  const b2 = await batchRes2.json();
  console.log('\nAll batches sample:', JSON.stringify(b2, null, 2));
}

main().catch(console.error);
