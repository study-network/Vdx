const fs = require('fs');
const env = fs.readFileSync('d:/VidyaX/website/.env.local', 'utf8');
const urlMatch = env.match(/NEXT_PUBLIC_SUPABASE_URL=(.*)/);
const keyMatch = env.match(/SUPABASE_SERVICE_ROLE_KEY=(.*)/);
const url = urlMatch[1].replace(/['"]/g, '').trim();
const key = keyMatch[1].replace(/['"]/g, '').trim();

fetch(`${url}/rest/v1/apps?id=eq.1e85504b-dedb-44c0-bd89-4f85287c965c&select=*`, {
  headers: {
    'apikey': key,
    'Authorization': 'Bearer ' + key
  }
})
.then(r => r.json())
.then(d => {
  console.log(JSON.stringify(d, null, 2));
})
.catch(e => console.error(e));
