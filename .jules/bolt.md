## 2026-06-24 - Prevent O(N) database scans for row counts
**Learning:** Fetching an entire table or column (e.g., `.select('cache_key')`) just to get a row count via `.length` causes severe memory overhead and inaccurate results due to default pagination limits. Using `{ count: 'exact' }` on the primary paginated query eliminates the need for a secondary full-table fetch.
**Action:** Always extract `count` from the initial paginated `.select('...', { count: 'exact' })` query instead of making a redundant full-table data request.
