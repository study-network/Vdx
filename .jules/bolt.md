## 2024-05-24 - Avoid redundant Supabase queries by grouping aggregations
**Learning:** In Next.js API routes hitting Supabase, requesting the same table multiple times in a `Promise.all` for different data slices (like unique users, full details, counts) causes redundant DB load and allocates excessive memory.
**Action:** Consolidate these queries. Fetch the detailed data once, and compute the aggregations (counts, unique sizes) in a single-pass Node.js loop. This severely reduces execution time and query overhead.
