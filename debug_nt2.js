/**
 * ROOT CAUSE ANALYSIS for chapterDetails returning 404
 * 
 * FLOW:
 * 1. chapters route fetches folders from NextToppers API
 * 2. Proxy maps them: id = item.entity_id || item.id
 * 3. Flutter subject_detail_screen.dart line 263 reads:
 *    chapterId = chapter['_id'] ?? chapter['id'] ?? chapter['chapterId']
 *    → It gets chapter['id'] which is now = entity_id (a numeric string like "12345")
 * 
 * 4. Flutter sends chapterId="12345" to chapterDetails
 * 5. Proxy payloadTemplate: {"folder_id": "{chapter_id}"}
 * 6. BUT! Lines 173-180 in proxy only convert batch_id UUID → numeric.
 *    chapter_id is passed as-is.
 * 
 * KEY QUESTION: What does the chapters response actually look like?
 * Let's fetch it live to see what entity_id looks like.
 */

const fs = require('fs');
const env = fs.readFileSync('d:/VidyaX/website/.env.local', 'utf8');
const urlMatch = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/);
const keyMatch = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/);
const supaUrl = urlMatch[1].replace(/['"]/g, '').trim();
const supaKey = keyMatch[1].replace(/['"]/g, '').trim();
const apiKey = 'NDAxMDc0MTcwODQ4NTI3ODE1ODU4MDU2MjEzNzA0Nzk4NDgx';

// Fetch real apiConfig for Next Toppers
async function main() {
  const appRes = await fetch(`${supaUrl}/rest/v1/apps?id=eq.e8716e0c-290b-4865-b702-80e6e990c24b&select=apiConfig`, {
    headers: { 'apikey': supaKey, 'Authorization': 'Bearer ' + supaKey }
  });
  const [app] = await appRes.json();
  const routes = app.apiConfig.routes;
  const chaptersRoute = routes.find(r => r.key === 'chapters');
  const chapterDetailsRoute = routes.find(r => r.key === 'chapterDetails');
  const headers = chaptersRoute.headers || {};

  // We need a real batch_id. Let's get from Supabase batches table.
  const batchRes = await fetch(`${supaUrl}/rest/v1/batches?app_id=eq.e8716e0c-290b-4865-b702-80e6e990c24b&select=id,name,externalId&limit=3`, {
    headers: { 'apikey': supaKey, 'Authorization': 'Bearer ' + supaKey }
  });
  const batches = await batchRes.json();
  console.log('Sample batches:', JSON.stringify(batches.map(b => ({id: b.id, name: b.name, externalId: b.externalId})), null, 2));

  if (!batches[0]) { console.log('No batches found'); return; }
  
  const batch = batches[0];
  // batch.id is UUID like "00000000-0000-0000-0000-12345"
  // Extract numeric part
  const numericBatchId = parseInt((batch.externalId || batch.id).split('-').pop() || '0', 10).toString();
  console.log(`\nUsing batch: ${batch.name}, numericId: ${numericBatchId}`);

  // Call subjects endpoint first to get a subject_id
  const subjectsPayload = chaptersRoute.payloadTemplate
    ? JSON.parse(chaptersRoute.payloadTemplate.replace('{batch_id}', numericBatchId).replace('{subject_id}', '0').replace('{folder_id}', '0'))
    : {};
  
  // Use the subjects route instead
  const subjectsRoute = routes.find(r => r.key === 'subjects');
  const subjectsPayloadStr = subjectsRoute.payloadTemplate
    .replace(/{batch_id}/g, numericBatchId);
  
  console.log('\nFetching subjects with payload:', subjectsPayloadStr);
  const subRes = await fetch(subjectsRoute.url, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: subjectsPayloadStr
  });
  const subData = await subRes.json();
  const subjects = subData.data || [];
  console.log(`Got ${subjects.length} subjects`);
  if (subjects.length === 0) { console.log('No subjects, check auth'); return; }

  const subject = subjects[0];
  console.log('First subject entity_id:', subject.entity_id, 'title:', subject.title);
  
  // Now fetch chapters for this subject
  const chapPayloadStr = chaptersRoute.payloadTemplate
    .replace(/{batch_id}/g, numericBatchId)
    .replace(/{subject_id}/g, subject.entity_id);
  
  console.log('\nFetching chapters with payload:', chapPayloadStr);
  const chapRes = await fetch(chaptersRoute.url, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: chapPayloadStr
  });
  const chapData = await chapRes.json();
  const chapters = chapData.data || [];
  console.log(`Got ${chapters.length} chapters/items`);
  
  // Show what items look like
  chapters.slice(0, 3).forEach((item, i) => {
    console.log(`\nItem ${i}: type=${item.type}, entity_id=${item.entity_id}, id=${item.id}, title=${item.title}`);
  });

  // Now try chapterDetails with entity_id of first folder
  const firstFolder = chapters.find(c => c.type === 'folder');
  if (!firstFolder) {
    console.log('\n⚠️  NO FOLDERS FOUND - all items are direct content (files)!');
    console.log('This means chapters screen is showing raw content items as "chapters"');
    console.log('The proxy chapters handler created a fake "All Content" chapter with id=subject_id');
    console.log('So chapter_id sent to chapterDetails = subject_id =', subject.entity_id);
    
    // Test chapterDetails with subject_id as folder_id
    const detPayloadStr = chapterDetailsRoute.payloadTemplate
      .replace(/{batch_id}/g, numericBatchId)
      .replace(/{chapter_id}/g, subject.entity_id);
    console.log('\nTesting chapterDetails with subject_id as folder_id:', detPayloadStr);
    const detRes = await fetch(chapterDetailsRoute.url, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: detPayloadStr
    });
    const detData = await detRes.json();
    console.log('chapterDetails response responseCode:', detData.responseCode, 'count:', (detData.data || []).length);
    return;
  }

  console.log('\nFirst folder entity_id:', firstFolder.entity_id);
  const detPayloadStr = chapterDetailsRoute.payloadTemplate
    .replace(/{batch_id}/g, numericBatchId)
    .replace(/{chapter_id}/g, firstFolder.entity_id);
  
  console.log('Fetching chapterDetails with payload:', detPayloadStr);
  const detRes = await fetch(chapterDetailsRoute.url, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: detPayloadStr
  });
  const detData = await detRes.json();
  console.log('chapterDetails responseCode:', detData.responseCode, 'count:', (detData.data || []).length);
  if (detData.data && detData.data[0]) {
    console.log('First item type:', detData.data[0].type, 'title:', detData.data[0].title);
  }
}

main().catch(console.error);
