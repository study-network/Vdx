## 2026-06-27 - Combine Queries
**Learning:** Reduce redundant queries by combining data and count fetching, and aggregating data via single-pass loops in Node.
**Action:** Use `.select('...', { count: 'exact' })` and aggregate counts in memory when possible.
