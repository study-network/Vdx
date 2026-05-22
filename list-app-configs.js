const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(supabaseUrl, serviceRoleKey);

async function test() {
  const { data: apps, error } = await supabase.from('apps').select('*');
  if (error) {
    console.error("Error fetching apps:", error);
    return;
  }
  
  for (const app of apps) {
    console.log(`=== App: ${app.title || app.id} ===`);
    console.log(JSON.stringify(app, null, 2));
  }
}

test();
