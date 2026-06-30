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

async function main() {
  const { data, error } = await supabase.from('subjects').select('*').limit(1);
  if (error) {
    console.error('Error fetching subjects:', error);
  } else {
    console.log('Sample subject record:', data);
  }
}

main().catch(console.error);
