const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(supabaseUrl, serviceRoleKey);

async function test() {
  const { data: app, error } = await supabase.from('apps').select('*').eq('id', '2bc0852a-9439-476d-80ef-6c1889e1f913').maybeSingle();
  if (error) {
    console.error("Error fetching app:", error);
    return;
  }
  console.log("=== APICONFIG ===");
  console.log(JSON.stringify(app.apiConfig, null, 2));
}

test();
