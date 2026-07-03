## 2024-05-23 - Single-Pass Query and Loop Optimizations

**Learning:** Running multiple parallel queries against the exact same Supabase table for different data aggregations (e.g., getting counts, unique users, and detailed associations) increases database load, latency, and memory bloat. Chained array maps and loops in Node.js also add CPU overhead.
**Action:** Combine redundant database calls into single queries using `.select('..., { count: "exact" }')` and calculate all metrics (like counts, unique sets, maps) simultaneously within a single-pass loop over the combined data.
