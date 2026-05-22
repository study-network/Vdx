const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(supabaseUrl, serviceRoleKey);

async function test() {
  // Let's get the list of tables we can query, or let's try querying user accounts, settings, apps
  const { data: configs } = await supabase.from('app_config').select('*');
  console.log("Config entries:", configs);

  const { data: apps } = await supabase.from('apps').select('*');
  console.log("Apps count:", apps?.length);
  if (apps) {
    for (const app of apps) {
      console.log(`App: ${app.name} (${app.id})`);
      if (app.apiConfig) {
        console.log("  has apiConfig keys:", Object.keys(app.apiConfig));
        if (app.apiConfig.routes) {
          console.log("  Routes keys:", app.apiConfig.routes.map(r => r.key));
          const batches = app.apiConfig.routes.find(r => r.key === 'batches');
          if (batches) {
            console.log("  Batches headers:", JSON.stringify(batches.headers).substring(0, 300));
          }
        }
      }
    }
  }

  // Check if there is an auth schema / users
  // Wait, let's try querying from public schema users
  const { data: publicUsers, error: usersError } = await supabase.from('users').select('*').limit(5);
  if (usersError) {
    console.log("Error querying public.users:", usersError.message);
  } else {
    console.log("Public users:", publicUsers);
  }
}

test();
