const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(supabaseUrl, serviceRoleKey);

async function test() {
  const { data: cacheEntries, error } = await supabase
    .from('api_cache')
    .select('cache_key, endpoint')
    .like('endpoint', '%penpencil.co%')
    .limit(100);

  if (error) {
    console.error("Error fetching cache:", error);
    return;
  }
  
  console.log(`Found ${cacheEntries.length} cache entries:`);
  for (const entry of cacheEntries) {
    console.log(`- Key: ${entry.cache_key}, Endpoint: ${entry.endpoint}`);
  }
}

test();
