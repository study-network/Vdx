## 2026-05-21 - [O(N) DB Scan Optimization]
**Learning:** In Supabase queries, avoid fetching an entire table (e.g., .select('id') without limits) just to get a row count, as this causes severe memory overhead and full table scans.
**Action:** Instead, reuse the exact count returned by a preceding paginated query using { count: 'exact' } whenever possible to prevent performance bottlenecks.
