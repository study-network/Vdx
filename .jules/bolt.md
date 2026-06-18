## 2026-06-18 - Combine Supabase Queries for Aggregation
**Learning:** When querying the exact same Supabase table for different data aggregations (e.g. fetching user IDs vs batch enrolments), running multiple parallel queries using `Promise.all` is a severe performance anti-pattern. It causes redundant database load, network overhead, and memory allocation.
**Action:** Combine them into a single select query and perform the aggregations in Node.js using a single-pass loop.
