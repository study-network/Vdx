const fs = require('fs');
const env = fs.readFileSync('d:/VidyaX/website/.env.local', 'utf8');
const urlMatch = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/);
const keyMatch = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/);
const url = urlMatch[1].replace(/['"]/g, '').trim();
const key = keyMatch[1].replace(/['"]/g, '').trim();

const NT_IDS = [
  'e8716e0c-290b-4865-b702-80e6e990c24b', // Next Toppers
  '50673b36-e9ed-405c-aee0-0bcf6b2970af', // Mission Jeet
];

async function main() {
  for (const id of NT_IDS) {
    const res = await fetch(`${url}/rest/v1/apps?id=eq.${id}&select=id,title,apiConfig`, {
      headers: { 'apikey': key, 'Authorization': 'Bearer ' + key }
    });
    const data = await res.json();
    if (data && data[0]) {
      const app = data[0];
      console.log(`\n=== ${app.title} (${app.id}) ===`);
      const routes = app.apiConfig?.routes || [];
      routes.forEach(r => {
        console.log(`  [${r.key}] method=${r.method || 'GET'}`);
        console.log(`    url: ${r.url}`);
        if (r.payloadTemplate) console.log(`    payload: ${r.payloadTemplate}`);
      });
    }
  }
}
main().catch(console.error);
