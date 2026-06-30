const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env.local') });

async function run() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing Supabase config.');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  console.log('Altering banners table to add section_id...');
  const sql = `
    ALTER TABLE public.banners ADD COLUMN IF NOT EXISTS section_id TEXT DEFAULT 'home';
  `;

  const { data, error } = await supabase.rpc('exec_sql', { query: sql });
  if (error) {
    console.error('Failed to alter banners table:', error);
    process.exit(1);
  }

  console.log('Successfully altered banners table! Added column section_id.');
  process.exit(0);
}

run();
