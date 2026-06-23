## 2024-06-23 - Prevent N+1 queries by combining count & data fetching

**Learning:** When needing both exact row counts and full datasets from Supabase (e.g. counting enrollments and unique users across an entire App's batch), using `Promise.all` with duplicate parallel queries (`.select('*', { count: 'exact', head: true })` AND `.select(...)`) causes unnecessary database load and latency.
**Action:** Always combine the query using `.select('id,...', { count: 'exact' })` (without `head: true`) to return both the dataset and the exact row count in a single request, then use single-pass Node.js loops to compute aggregations like `uniqueUserCount` and mappings.
