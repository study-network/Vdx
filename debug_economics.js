/**
 * Debug Economics subject specifically (entity_id=7874, batch_id=110)
 * User reported Economics has 29 lectures but chapters show 0 lectures
 */
const fs = require('fs');
const env = fs.readFileSync('.env.local', 'utf8');
const urlMatch = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/);
const keyMatch = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/);
const supaUrl = urlMatch[1].replace(/['"]/g, '').trim();
const supaKey = keyMatch[1].replace(/['"]/g, '').trim();

async function main() {
  const appRes = await fetch(`${supaUrl}/rest/v1/apps?id=eq.e8716e0c-290b-4865-b702-80e6e990c24b&select=apiConfig`, {
    headers: { 'apikey': supaKey, 'Authorization': 'Bearer ' + supaKey }
  });
  const [app] = await appRes.json();
  const routes = app.apiConfig.routes;
  const chaptersRoute  = routes.find(r => r.key === 'chapters');
  const detailsRoute   = routes.find(r => r.key === 'chapterDetails');
  const authHeaders = { ...(chaptersRoute.headers || {}), 'content-type': 'application/json' };

  const numericBatchId = '110';
  const economicsEntityId = '7874'; // From previous run

  // ── Economics Chapters ──
  const chapPayload = chaptersRoute.payloadTemplate
    .replace(/{batch_id}/g, numericBatchId)
    .replace(/{subject_id}/g, economicsEntityId);
  console.log('Fetching Economics chapters...\nPayload:', chapPayload);
  const chapRes = await fetch(chaptersRoute.url, { method: 'POST', headers: authHeaders, body: chapPayload });
  const chapData = await chapRes.json();
  const chapItems = chapData.data || [];
  
  console.log(`\nEconomics chapters raw (${chapItems.length} items):`);
  chapItems.forEach((c, i) => console.log(`  [${i}] entity_id=${c.entity_id}  type=${c.type}  title=${c.title}`));

  const folders = chapItems.filter(c => c.type === 'folder');
  const files   = chapItems.filter(c => c.type !== 'folder');
  console.log(`\n  → ${folders.length} folders, ${files.length} direct files`);

  // ── What proxy "chapters" handler does ──
  console.log('\n=== What proxy returns as chapters ===');
  if (files.length > 0 && folders.length === 0) {
    console.log('CASE: All files, no folders → proxy creates fake "All Content" chapter');
    console.log('  Fake chapter id = subject_id =', economicsEntityId);
    console.log('  Flutter sends chapter_id =', economicsEntityId, 'to chapterDetails');
    
    // Test chapterDetails with subject_id
    const detPayload = detailsRoute.payloadTemplate
      .replace(/{batch_id}/g, numericBatchId)
      .replace(/{chapter_id}/g, economicsEntityId);
    const detRes = await fetch(detailsRoute.url, { method: 'POST', headers: authHeaders, body: detPayload });
    const detData = await detRes.json();
    console.log(`\n  ChapterDetails result: responseCode=${detData.responseCode}, message="${detData.message}"`);
    console.log(`  data count = ${(detData.data||[]).length}`);
    if ((detData.data||[]).length > 0) {
      detData.data.slice(0, 3).forEach(i => console.log(`    type=${i.type}  title=${i.title}`));
    }
    return;
  }

  // ── Each chapter folder → chapterDetails ──
  for (const folder of folders.slice(0, 4)) {
    console.log(`\n--- Chapter: "${folder.title}" (entity_id=${folder.entity_id}) ---`);
    const detPayload = detailsRoute.payloadTemplate
      .replace(/{batch_id}/g, numericBatchId)
      .replace(/{chapter_id}/g, folder.entity_id);
    const detRes = await fetch(detailsRoute.url, { method: 'POST', headers: authHeaders, body: detPayload });
    const detData = await detRes.json();
    const detItems = detData.data || [];
    console.log(`  responseCode=${detData.responseCode}, items=${detItems.length}`);
    
    const subFolders = detItems.filter(i => i.type === 'folder');
    const directFiles = detItems.filter(i => i.type !== 'folder');
    console.log(`  sub-folders: ${subFolders.length}, direct files: ${directFiles.length}`);
    
    subFolders.forEach(sf => console.log(`    [folder] entity_id=${sf.entity_id}  title=${sf.title}`));
    directFiles.slice(0, 2).forEach(df => console.log(`    [file]   entity_id=${df.entity_id}  title=${df.title}`));
    
    // KEY: If chapterDetails returns sub-folders (Lectures/Notes/DPP),
    // the proxy's chapterDetails handler tries to fetch the contents of the right sub-folder.
    // But if it returns 404, this means sub-folder fetch is failing!
    if (subFolders.length > 0) {
      console.log('  → Contains sub-folders, proxy will try second fetch for contentType');
      // Simulate proxy: find Lectures folder
      const lectureFolder = subFolders.find(f => /lecture|video/i.test(f.title));
      if (lectureFolder) {
        console.log(`  → Lecture sub-folder found: "${lectureFolder.title}" id=${lectureFolder.entity_id}`);
        // Proxy fetches this folder's content
        const secondPayload = JSON.stringify({
          course_id: numericBatchId,
          folder_id: lectureFolder.entity_id,
          page: '1', limit: '1000', keyword: '', parent_course_id: '0', is_free: ''
        });
        const secondRes = await fetch(detailsRoute.url, { method: 'POST', headers: authHeaders, body: secondPayload });
        const secondData = await secondRes.json();
        console.log(`  → Lecture folder content: responseCode=${secondData.responseCode}, items=${(secondData.data||[]).length}`);
        (secondData.data||[]).slice(0,2).forEach(i => console.log(`      ${i.type}: ${i.title}`));
      } else {
        console.log('  → NO lecture folder found! Proxy will return empty array for videos.');
        console.log('     Available folders:', subFolders.map(f => f.title).join(', '));
      }
    }
  }
}

main().catch(console.error);
