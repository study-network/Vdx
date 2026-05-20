const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
  const { data, error } = await supabase.from('study_group_messages').select('reply_to').limit(1);
  if (error) {
    console.log("Column reply_to does not exist or error occurred:", error.message);
  } else {
    console.log("Column reply_to exists! Data:", data);
  }
}
check();
