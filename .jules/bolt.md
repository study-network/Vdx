## 2024-06-19 - Avoid parallel queries for different data aggregations
**Learning:** Querying the exact same Supabase table for different data aggregations using Promise.all adds database load and overhead.
**Action:** Combine them into a single select query and perform the aggregations in Node.js using a single-pass loop.
