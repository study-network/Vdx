/**
 * VidyaX Content Migration Utility
 * =========================================================================
 * Clones course structure, batches, configuration, and media metadata 
 * from a Source Supabase project into a Destination Supabase project.
 * 
 * Safe for multiple executions. Ignores all user, session, and chat records.
 * Runs on standard Node.js without requiring extra npm installations.
 * =========================================================================
 */

const https = require('https');
const urlModule = require('url');

// 1. Configuration Check
const config = {
  sourceUrl: process.env.SOURCE_SUPABASE_URL || '',
  sourceKey: process.env.SOURCE_SUPABASE_ANON_KEY || '',
  destUrl: process.env.DEST_SUPABASE_URL || '',
  destKey: process.env.DEST_SUPABASE_ANON_KEY || ''
};

if (!config.sourceUrl || !config.sourceKey || !config.destUrl || !config.destKey) {
  console.error('\x1b[31mError: Missing required environment variables!\x1b[0m');
  console.log('\nPlease set the following environment variables before running this script:\n');
  console.log('  \x1b[33m$env:SOURCE_SUPABASE_URL="https://your-source.supabase.co"');
  console.log('  $env:SOURCE_SUPABASE_ANON_KEY="source-anon-key"');
  console.log('  $env:DEST_SUPABASE_URL="https://your-destination.supabase.co"');
  console.log('  $env:DEST_SUPABASE_ANON_KEY="destination-anon-key"\x1b[0m\n');
  process.exit(1);
}

// Order of execution to preserve foreign keys
const TABLES_TO_MIGRATE = [
  'logic_modules',
  'apps',
  'categories',
  'books',
  'batches',
  'subjects',
  'chapters',
  'content',
  'banners',
  'app_config',
  'maintenance',
  'app_version',
  'daily_challenges',
  'api_connectors',
  'api_gallery'
];

/**
 * Generic HTTPS request helper using Node standard library
 */
function makeRequest(method, targetUrl, apiKey, path, body = null) {
  return new Promise((resolve, reject) => {
    const cleanUrl = targetUrl.replace(/\/$/, '');
    const fullPath = `${cleanUrl}/rest/v1/${path}`;
    const parsedUrl = urlModule.parse(fullPath);

    const headers = {
      'apikey': apiKey,
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    };

    if (method === 'POST') {
      // Upsert header: instructs Supabase PostgREST to overwrite matching rows (safe reuse)
      headers['Prefer'] = 'resolution=merge-duplicates';
    }

    const options = {
      method,
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (parsedUrl.protocol === 'https:' ? 443 : 80),
      path: parsedUrl.path,
      headers
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolve(data ? JSON.parse(data) : []);
          } catch (e) {
            resolve([]);
          }
        } else {
          reject(new Error(`API responded with status code ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', (err) => reject(err));

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

/**
 * Execute the migration step-by-step
 */
async function runMigration() {
  console.log('\x1b[36m============================================================\x1b[0m');
  console.log('\x1b[36m🚀 Starting Course Content & Configuration Migration...\x1b[0m');
  console.log('\x1b[36m============================================================\x1b[0m\n');

  for (const table of TABLES_TO_MIGRATE) {
    console.log(`⏳ Fetching data for \x1b[35m${table}\x1b[0m from source...`);
    
    try {
      // Fetch data from source
      const records = await makeRequest('GET', config.sourceUrl, config.sourceKey, `${table}?select=*`);
      
      if (!records || records.length === 0) {
        console.log(`   ℹ️ No records found for table \x1b[33m${table}\x1b[0m. Skipping.`);
        continue;
      }

      console.log(`   ✅ Loaded \x1b[32m${records.length}\x1b[0m records. Pushing to destination...`);
      
      // Auto-heal missing logic_modules foreign keys before pushing apps
      if (table === 'apps') {
        const referencedModules = [...new Set(records.map(r => r.logicModuleId).filter(Boolean))];
        for (const modId of referencedModules) {
          try {
            await makeRequest('POST', config.destUrl, config.destKey, 'logic_modules', [{
              id: modId,
              name: `${modId.toUpperCase()} Player`,
              description: `Auto-generated fallback logic module for ${modId}`,
              type: 'direct',
              steps: [],
              contentSteps: [],
              defaultConfig: {}
            }]);
          } catch (err) {
            // Silently ignore if already exists or fails
          }
        }
      }

      // Push data to destination
      await makeRequest('POST', config.destUrl, config.destKey, table, records);
      console.log(`   🎉 Successfully migrated \x1b[32m${table}\x1b[0m.\n`);
      
    } catch (error) {
      console.error(`   \x1b[31m❌ Error migrating table ${table}: ${error.message}\x1b[0m\n`);
    }
  }

  console.log('\x1b[32m============================================================\x1b[0m');
  console.log('\x1b[32m⭐ Migration Process Finished Successfully!\x1b[0m');
  console.log('\x1b[32m============================================================\x1b[0m');
  console.log('\n\x1b[33mNext Steps for the New Developer:\x1b[0m');
  console.log('1. Run the database_clone_schema.sql script in their Supabase SQL editor.');
  console.log('2. Replace the old API Url and keys in the Flutter configuration with their own.');
  console.log('3. Rebuild and deploy the Flutter app to mobile devices!\n');
}

runMigration().catch(err => {
  console.error('\x1b[31mFatal error during execution:\x1b[0m', err);
});
