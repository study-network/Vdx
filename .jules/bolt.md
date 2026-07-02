## 2024-05-24 - Do not replace DB sorting with JS in-memory array sorting on bounded responses
**Learning:** Replacing database-level operations (like `ORDER BY ... LIMIT`) with application-level full-table data fetches and in-memory JavaScript array sorting `.sort().slice()` introduces severe regressions (event loop blocking, correctness bugs with postgREST limits).
**Action:** When consolidating queries, always preserve dedicated database-level sorting queries rather than pulling down large datasets for O(N log N) node.js processing.
