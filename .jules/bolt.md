## 2026-06-16 - Optimize Supabase Query Batching
**Learning:** Querying the exact same Supabase table for different data aggregations (e.g., fetching user IDs vs batch enrolments) using multiple parallel `Promise.all` queries is a bottleneck.
**Action:** Combine them into a single select query and perform the aggregations in Node.js using a single-pass loop to reduce redundant database load and memory allocation.
