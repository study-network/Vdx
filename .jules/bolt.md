## 2026-06-21 - Combine Multiple Database Queries and Loop Iterations in Node.js
**Learning:** When multiple aggregations (like count, list of IDs, full row data) need to be extracted from a single table (e.g. enrollments), executing multiple parallel Promise.all Supabase queries creates redundant database overhead. In addition, iterating over the large results with multiple chained .map() and .forEach() increases memory allocation.
**Action:** Combine them into a single .select('colA, colB', { count: 'exact' }) and process the returned data set exactly once in a single-pass for-loop.
