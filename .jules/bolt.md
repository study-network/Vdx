## 2026-06-29 - Combine redundant Supabase queries for data aggregation
**Learning:** Running multiple parallel Supabase queries () that fetch counts or subsets of data from the exact same table (e.g., getting `userId` vs batch associations for enrollments) adds unnecessary network latency and database overhead.
**Action:** Always merge multiple redundant queries for the same table into a single `.select` call that fetches all required columns, and perform necessary data aggregations/counting in-memory using a single-pass loop.
## 2024-05-24 - Combine redundant Supabase queries for data aggregation
**Learning:** Running multiple parallel Supabase queries (Promise.all) that fetch counts or subsets of data from the exact same table (e.g., getting userId vs batch associations for enrollments) adds unnecessary network latency and database overhead.
**Action:** Always merge multiple redundant queries for the same table into a single .select call that fetches all required columns, and perform necessary data aggregations/counting in-memory using a single-pass loop.
