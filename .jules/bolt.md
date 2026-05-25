## 2024-05-25 - Avoid O(N) Array Fetching for Counts
**Learning:** Fetching entire database tables without pagination (`.select('cache_key')`) just to find the length of the results causes severe memory overhead and O(N) database scans, particularly in Next.js API routes that scale poorly.
**Action:** When row counts are needed, reuse the `count` property returned by an already paginated query (by utilizing Supabase's `{ count: 'exact' }` option) instead of issuing a separate full-table select.
