## 2024-06-26 - Optimize analytics queries
**Learning:** When querying the exact same Supabase table for different data aggregations within a single API route, do not run multiple parallel queries using Promise.all. Combine them into a single select query and perform the aggregations in Node.js using a single-pass loop to reduce redundant database load and memory allocation.
**Action:** Use a single Supabase query and process the results in JavaScript.
