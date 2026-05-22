const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Supabase credentials missing from .env.local!');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey);

async function checkTokens() {
  console.log('Fetching tokens from pw_tokens table...');
  const { data, error } = await supabase
    .from('pw_tokens')
    .select('*');
    
  if (error) {
    console.error('Error fetching pw_tokens:', error);
  } else {
    console.log(`Found ${data?.length || 0} tokens:`);
    console.log(JSON.stringify(data, null, 2));
  }
}

checkTokens();
