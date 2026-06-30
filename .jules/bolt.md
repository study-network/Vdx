## 2026-06-30 - Combine Queries and Single-Pass Loops
**Learning:** When querying the exact same Supabase table for different data aggregations (e.g., fetching user IDs vs batch enrolments), do not run multiple parallel queries using Promise.all. This causes redundant database load and memory allocation. Also avoid chaining multiple array iterations.
**Action:** Combine them into a single select query and perform the aggregations in Node.js using a single-pass loop.
