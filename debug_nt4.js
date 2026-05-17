/**
 * FULL LIVE DEBUG: NT Commerce 11th batch (id 110)
 * Subjects → Chapters → ChapterDetails
 */
const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf8');
const urlMatch = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/);
const keyMatch = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/);
const supaUrl = urlMatch[1].replace(/['"]/g, '').trim();
const supaKey = keyMatch[1].replace(/['"]/g, '').trim();

async function main() {
  // Get apiConfig for Next Toppers
  const appRes = await fetch(`${supaUrl}/rest/v1/apps?id=eq.e8716e0c-290b-4865-b702-80e6e990c24b&select=apiConfig`, {
    headers: { 'apikey': supaKey, 'Authorization': 'Bearer ' + supaKey }
  });
  const [app] = await appRes.json();
  const routes = app.apiConfig.routes;
  const subjectsRoute = routes.find(r => r.key === 'subjects');
  const chaptersRoute  = routes.find(r => r.key === 'chapters');
  const detailsRoute   = routes.find(r => r.key === 'chapterDetails');
  const authHeaders = { ...(subjectsRoute.headers || {}), 'content-type': 'application/json' };

  // Use Commerce 11th batch → numeric id = 110
  const numericBatchId = '110';
  console.log(`=== Testing with batch_id = ${numericBatchId} ===\n`);

  // ── STEP 1: Subjects ──
  const subPayload = subjectsRoute.payloadTemplate.replace(/{batch_id}/g, numericBatchId);
  const subRes = await fetch(subjectsRoute.url, { method: 'POST', headers: authHeaders, body: subPayload });
  const subData = await subRes.json();
  const subjects = subData.data || [];
  console.log(`Subjects (${subjects.length}):`);
  subjects.slice(0, 5).forEach(s => console.log(`  entity_id=${s.entity_id}  type=${s.type}  title=${s.title}`));
  if (!subjects.length) { console.log('No subjects — auth may have expired'); return; }

  // Take first subject (should be Economics or similar)
  const subject = subjects[0];
  const subjectEntityId = subject.entity_id;
  console.log(`\n=== Using subject: "${subject.title}" entity_id=${subjectEntityId} ===\n`);

  // ── STEP 2: Chapters ──
  const chapPayload = chaptersRoute.payloadTemplate
    .replace(/{batch_id}/g, numericBatchId)
    .replace(/{subject_id}/g, subjectEntityId);
  const chapRes = await fetch(chaptersRoute.url, { method: 'POST', headers: authHeaders, body: chapPayload });
  const chapData = await chapRes.json();
  const chapItems = chapData.data || [];
  console.log(`Chapter items raw (${chapItems.length}):`);
  chapItems.slice(0, 5).forEach(c => console.log(`  entity_id=${c.entity_id}  type=${c.type}  title=${c.title}`));

  const folders = chapItems.filter(c => c.type === 'folder');
  const files   = chapItems.filter(c => c.type !== 'folder');
  console.log(`  → ${folders.length} folders, ${files.length} files`);

  if (folders.length === 0 && files.length > 0) {
    console.log('\n⚠️  PROBLEM FOUND: No folders! Items are direct files.');
    console.log('The proxy creates fake "All Content" chapter with id = subject_id =', subjectEntityId);
    console.log('Flutter then sends chapter_id =', subjectEntityId, '(which is subject_id)');
    console.log('ChapterDetails payload uses folder_id = chapter_id =', subjectEntityId);
    console.log('But the API already returned files at subject level — re-fetching same gives 404!\n');
    
    // The REAL fix: when chapterDetails is called with an id that has direct files,
    // we should return those files directly (not re-fetch with folder_id).
    // OR: we should detect this in the proxy and pass subject_id → folder_id → 0
    // but that would return ALL subjects again, not just this subject's files.
    
    // Test what happens if we call chapterDetails with this as folder_id
    const detPayload = detailsRoute.payloadTemplate
      .replace(/{batch_id}/g, numericBatchId)
      .replace(/{chapter_id}/g, subjectEntityId);
    console.log('Testing chapterDetails with folder_id =', subjectEntityId, '...');
    const detRes = await fetch(detailsRoute.url, { method: 'POST', headers: authHeaders, body: detPayload });
    const detData = await detRes.json();
    console.log('Result: responseCode=', detData.responseCode, 'message=', detData.message, 'data count=', (detData.data||[]).length);
    return;
  }

  // ── STEP 3: ChapterDetails for first folder ──
  const firstFolder = folders[0];
  console.log(`\n=== Testing chapterDetails for folder "${firstFolder.title}" entity_id=${firstFolder.entity_id} ===`);
  
  const detPayload = detailsRoute.payloadTemplate
    .replace(/{batch_id}/g, numericBatchId)
    .replace(/{chapter_id}/g, firstFolder.entity_id);
  console.log('Payload:', detPayload);
  const detRes = await fetch(detailsRoute.url, { method: 'POST', headers: authHeaders, body: detPayload });
  const detData = await detRes.json();
  const detItems = detData.data || [];
  console.log(`Response: responseCode=${detData.responseCode}, count=${detItems.length}`);
  detItems.slice(0, 3).forEach(i => console.log(`  type=${i.type}  entity_id=${i.entity_id}  title=${i.title}`));

  // ── Also check what happens via the proxy ──
  // The proxy's chapterDetails handler has a BUG in how it handles this specific case.
  // Let's trace through the proxy logic:
  console.log('\n=== PROXY LOGIC TRACE ===');
  console.log('1. Proxy resolves resolvedUrl = chapterDetailsRoute.url (POST, no URL placeholders)');
  console.log('2. Since method=POST and payloadTemplate exists, it fills {batch_id} and {chapter_id}');
  console.log('   batch_id comes from searchParams — proxy converts UUID "00000000-0000-0000-0000-110" → "110" ✓');
  console.log('   chapter_id comes from searchParams.get("chapter_id")');
  console.log('   But what does Flutter send as chapter_id?');
  console.log('');
  console.log('3. subject_detail_screen.dart line 263:');
  console.log('   chapterId = chapter["_id"] ?? chapter["id"] ?? chapter["chapterId"]');
  console.log('   After proxy mapping: chapter["id"] = item.entity_id (set in chapters handler)');
  console.log('   So Flutter sends chapter_id = entity_id of the folder (numeric, e.g. "998877")');
  console.log('');
  console.log('4. This SHOULD work correctly... unless the entity_id is NOT what the API expects');
  console.log('   OR the chapters handler returns wrong entity_id');
  console.log('');
  console.log('Let me check what entity_id the proxy\'s chapters handler would assign...');
  console.log('In proxy line 328: id = item.entity_id || item.id');
  if (folders.length > 0) {
    console.log(`First folder: entity_id=${firstFolder.entity_id}, id=${firstFolder.id}`);
    console.log('Flutter gets chapterId =', firstFolder.entity_id || firstFolder.id);
    console.log('ChapterDetails uses folder_id =', firstFolder.entity_id || firstFolder.id);
    console.log('Above test showed responseCode =', detData.responseCode);
  }
}

main().catch(console.error);
