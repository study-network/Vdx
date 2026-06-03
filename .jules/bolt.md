
## 2024-06-03 - Use Database-level Count Instead of JS Array Length for Performance
**Learning:** Querying an entire table or column (e.g., `.select('type')`) just to count the rows using `.length` causes severe memory overhead and O(N) database scans. It is also inaccurate due to PostgREST's default pagination limits.
**Action:** Always use `{ count: 'exact', head: true }` in Supabase queries to perform an efficient, database-level `COUNT(*)` without transferring unnecessary rows over the network.
