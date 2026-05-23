## 2024-05-24 - N+1 Memory Issue Avoidance
**Learning:** In Supabase queries, using `.select('*', { count: 'exact', head: true })` is good, but fetching entire tables to count is bad. Avoid fetching all rows to get counts.
**Action:** Re-use pagination counts or use count queries instead of returning full arrays when just length is needed.
