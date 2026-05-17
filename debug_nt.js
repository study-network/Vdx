/**
 * DEBUG: Simulate exactly what the proxy does for chapterDetails
 * 
 * THE PROBLEM: 
 * chapterDetails uses payloadTemplate with {chapter_id} 
 * But the proxy code DOESN'T use payloadTemplate for POST routes when 
 * going through the special NextToppers chapterDetails handler.
 * 
 * Let's test the actual upstream API call manually.
 */

const fs = require('fs');
const env = fs.readFileSync('d:/VidyaX/website/.env.local', 'utf8');
const urlMatch = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/);
const keyMatch = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/);
const supaUrl = urlMatch[1].replace(/['"]/g, '').trim();
const supaKey = keyMatch[1].replace(/['"]/g, '').trim();

// First: get a real chapter_id to test with
// We'll call the "chapters" route for NT with a known batch/subject

async function main() {
  const appId = 'e8716e0c-290b-4865-b702-80e6e990c24b';
  
  // Get apiConfig
  const appRes = await fetch(`${supaUrl}/rest/v1/apps?id=eq.${appId}&select=apiConfig`, {
    headers: { 'apikey': supaKey, 'Authorization': 'Bearer ' + supaKey }
  });
  const [app] = await appRes.json();
  const routes = app.apiConfig.routes;

  const chaptersRoute = routes.find(r => r.key === 'chapters');
  const chapterDetailsRoute = routes.find(r => r.key === 'chapterDetails');
  
  console.log('chapterDetails route:', JSON.stringify(chapterDetailsRoute, null, 2));
  
  // The proxy uses route.url (not payloadTemplate) for the second fetch inside chapterDetails handler
  // Let's see line 370 of proxy: const secondRes = await fetch(route.url, { method: route.method, ...})
  // route.url = "https://course.nexttoppers.com/course/all-content"
  // That's a POST, so it needs a body. But at line 370-374, the body is the secondPayload (correct)
  
  // But the FIRST call - what payload does it send?
  // The proxy resolves {chapter_id} from searchParams into resolvedUrl
  // BUT chapterDetails URL has NO placeholders in URL - it's a POST with payloadTemplate
  // So resolvedUrl = "https://course.nexttoppers.com/course/all-content" (no placeholders)
  // Then route.method = POST, so it goes to the payloadTemplate branch (line 211)
  // payloadTemplate = {"course_id":"{batch_id}","folder_id":"{chapter_id}",...}
  // chapter_id comes from searchParams - this should work!
  
  // BUT WAIT - look at lines 173-180:
  // It converts batch_id from UUID format "00000000-0000-0000-0000-NUMERIC" to just NUMERIC
  // Does the Flutter app send chapter_id as a UUID-wrapped numeric too?
  // If so, that UUID -> numeric conversion only happens for batch_id/BatchId, NOT chapter_id!
  
  console.log('\n=== KEY INSIGHT ===');
  console.log('The proxy converts batch_id UUID->numeric but NOT chapter_id/subject_id!');
  console.log('If Flutter sends chapter_id as a padded UUID like "00000000-0000-0000-0000-12345"');
  console.log('then folder_id in the payload will be the full UUID string, not the numeric ID');
  console.log('causing a 404 from NextToppers API');
}

main().catch(console.error);
