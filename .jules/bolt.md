## 2024-06-28 - Optimize Analytics Aggregation
**Learning:** When needing both count and full row data for processing metrics like unique users and batch distribution, fetching them in separate queries causes unnecessary database overhead and redundant data transfer. Combine `.select('...', { count: 'exact' })` without `head: true` to fetch data and count simultaneously.
**Action:** Use a single-pass loop on the combined fetched data to compute multiple aggregations (like unique counts and distributions) in Node.js instead of multiple `Promise.all` queries.
