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
  console.log('Fetching batch 6a268a36b927c1a84afff936...');
  const { data: batch, error } = await supabase
    .from('batches')
    .select('*')
    .eq('id', '6a268a36b927c1a84afff936')
    .maybeSingle();

  if (error) {
    console.error('Error fetching batch:', error);
  } else {
    console.log('Batch from DB:', batch);
  }
}

main().catch(console.error);
