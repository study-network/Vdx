## 2026-06-07 - Optimize Supabase API parallel queries
**Learning:** Running multiple parallel Supabase queries against the exact same table (e.g., getting unique users and getting batch enrollments) creates redundant network requests, unnecessary DB load, and increases overall latency. Combining these fields into a single query and using a single-pass Node.js loop reduces both database load and memory allocation.
**Action:** When querying the same table for different data aggregations, combine them into a single select query and perform the aggregation in Node.js with a single-pass loop.
