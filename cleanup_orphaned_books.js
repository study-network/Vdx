const { createClient } = require('@supabase/supabase-js');
const path = require('path');

// Load environment variables from .env.local
require('dotenv').config({ path: path.resolve(__dirname, '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false
  }
});

async function main() {
  console.log("Starting cleanup of orphaned books and cover images...");

  // 1. Fetch all books from the database
  console.log("Fetching books from database...");
  const { data: dbBooks, error: dbError } = await supabase
    .from('books')
    .select('id, title, fileUrl, coverUrl');

  if (dbError) {
    console.error("Error fetching books from database:", dbError);
    process.exit(1);
  }

  console.log(`Found ${dbBooks.length} active books in the database.`);

  // 2. Map all active file paths
  const activePdfPaths = new Set();
  const activeCoverPaths = new Set();

  // Helper to extract relative path from Supabase public URL
  // e.g. "https://gbgisaspglnffnchhhvn.supabase.co/storage/v1/object/public/books/user123/12345.pdf"
  // -> "user123/12345.pdf"
  function getRelativePath(url, bucketName) {
    if (!url) return null;
    const marker = `/public/${bucketName}/`;
    const index = url.indexOf(marker);
    if (index !== -1) {
      // Decode URL characters (like spaces or special characters) to match filenames
      try {
        return decodeURIComponent(url.substring(index + marker.length));
      } catch (e) {
        return url.substring(index + marker.length);
      }
    }
    return null;
  }

  for (const book of dbBooks) {
    const pdfPath = getRelativePath(book.fileUrl, 'books');
    if (pdfPath) {
      activePdfPaths.add(pdfPath);
    }
    const coverPath = getRelativePath(book.coverUrl, 'cover_image');
    if (coverPath) {
      activeCoverPaths.add(coverPath);
    }
  }

  console.log(`Active PDFs in DB: ${activePdfPaths.size}`);
  console.log(`Active Supabase Cover Images in DB: ${activeCoverPaths.size}`);

  // 3. Clean up the 'books' bucket
  await cleanBucket('books', activePdfPaths);

  // 4. Clean up the 'cover_image' bucket
  await cleanBucket('cover_image', activeCoverPaths);

  console.log("\nCleanup complete!");
}

async function cleanBucket(bucketName, activePaths) {
  console.log(`\nScanning bucket [${bucketName}]...`);
  
  // List all files in the bucket recursively
  const allStorageFiles = await getAllStorageFiles(bucketName);
  console.log(`Found ${allStorageFiles.length} total files in bucket [${bucketName}] storage.`);

  const orphanedFiles = [];
  let totalSavedBytes = 0;

  for (const file of allStorageFiles) {
    if (!activePaths.has(file.name)) {
      orphanedFiles.push(file.name);
      totalSavedBytes += file.size;
    }
  }

  console.log(`Found ${orphanedFiles.length} orphaned files in bucket [${bucketName}].`);

  if (orphanedFiles.length === 0) {
    console.log(`No orphaned files to delete from [${bucketName}].`);
    return;
  }

  // Delete orphaned files in batches of 100
  const batchSize = 100;
  for (let i = 0; i < orphanedFiles.length; i += batchSize) {
    const batch = orphanedFiles.slice(i, i + batchSize);
    console.log(`Deleting batch ${i / batchSize + 1} (${batch.length} files) from [${bucketName}]...`);
    const { data, error } = await supabase.storage.from(bucketName).remove(batch);
    if (error) {
      console.error(`Error deleting batch from [${bucketName}]:`, error);
    } else {
      console.log(`Successfully deleted ${batch.length} files.`);
    }
  }

  const savedMB = (totalSavedBytes / (1024 * 1024)).toFixed(2);
  console.log(`Saved ${savedMB} MB in [${bucketName}].`);
}

// Recursively lists all files in a bucket
async function getAllStorageFiles(bucketName, prefix = '') {
  let allFiles = [];
  let hasMore = true;
  let offset = 0;
  const limit = 100;

  while (hasMore) {
    const { data: items, error } = await supabase.storage.from(bucketName).list(prefix, {
      limit: limit,
      offset: offset,
      sortBy: { column: 'name', order: 'asc' }
    });

    if (error) {
      console.error(`Error listing items in bucket [${bucketName}] under prefix [${prefix}]:`, error);
      return [];
    }

    if (!items || items.length === 0) {
      break;
    }

    for (const item of items) {
      const relativePath = prefix ? `${prefix}/${item.name}` : item.name;
      
      // Directory detection in Supabase list API (id is null/undefined)
      const isFolder = !item.id; 
      
      if (isFolder) {
        // Recurse into directory
        const subFiles = await getAllStorageFiles(bucketName, relativePath);
        allFiles = allFiles.concat(subFiles);
      } else {
        allFiles.push({
          name: relativePath,
          size: item.metadata?.size || 0
        });
      }
    }

    if (items.length < limit) {
      hasMore = false;
    } else {
      offset += limit;
    }
  }

  return allFiles;
}

main().catch(err => {
  console.error("Unhandled error in main:", err);
});
