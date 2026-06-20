## 2026-06-20 - Combine Supabase query calls when extracting exact counts alongside data for multiple queries mapping
**Learning:** We shouldn't use `Promise.all` to request overlapping tables simultaneously if we can combine exact row counting with data queries and single-pass aggregations.
**Action:** Use a unified `.select(..., { count: 'exact' })` to get data and lengths simultaneously instead of redundant parallel full scans.
