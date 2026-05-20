const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '.env.local') });

async function runMigration() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://gbgisaspglnffnchhhvn.supabase.co';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    console.error('Error: SUPABASE_SERVICE_ROLE_KEY is not defined in .env.local');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
    },
  });

  const sqlPath = path.join(__dirname, 'db_migration_v2.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  console.log('Executing db_migration_v2.sql via exec_sql RPC...');

  const { data, error } = await supabase.rpc('exec_sql', { query: sql });

  if (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }

  console.log('Migration successful! Tables created and Realtime publications enabled.');
  process.exit(0);
}

runMigration().catch(err => {
  console.error('Unhandled error:', err);
  process.exit(1);
});
