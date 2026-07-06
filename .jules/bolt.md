## 2024-10-25 - Optimize Analytics Database Queries
**Learning:** When fetching multiple aggregations from the same Supabase table (e.g., total count, unique counts, and joined relationship data), separate parallel queries multiply database load. Combining them into a single data fetch with `{ count: "exact" }` and performing single-pass in-memory iterations drastically reduces database latency and node memory allocation.
**Action:** Always verify if multiple `Promise.all` queries targeting the same table can be merged into a single query followed by a unified local loop.
