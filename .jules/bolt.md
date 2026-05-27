## 2025-05-27 - [Supabase Optimization] O(N) Table Scan Avoidance
**Learning:** Selecting an entire column (e.g. `select('cache_key')`) just to determine the total number of rows via `.length` creates severe memory overhead and O(N) network bottlenecks for large tables.
**Action:** Always fetch the exact count directly from the database using `{ count: 'exact', head: true }` when only the total number of rows is needed, completely avoiding unnecessary data transfers over the network.
