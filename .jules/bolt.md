## 2023-10-24 - Supabase Aggregation Optimization
**Learning:** Fetching unbound data to calculate aggregations locally by fetching entire columns (e.g. `.select('type')`) from Supabase triggers severe memory bloat and hits default pagination limits, making count results inaccurate over large data sets.
**Action:** Always utilize `{ count: 'exact', head: true }` when calculating aggregations in Supabase, and use `Promise.all` across independent `.select` operations to perform them optimally without transferring rows over the network.
