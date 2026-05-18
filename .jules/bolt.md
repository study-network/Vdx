## 2024-05-18 - Optimize cache totalKeys DB query
**Learning:** Avoid unpaginated `.select('column')` queries on large tables just to get a row count, as this pulls huge arrays into Node memory and causes severe overhead (O(N)).
**Action:** When calculating total counts in endpoints that already query the same table with `{ count: 'exact' }`, reuse the `count` variable instead of executing an additional `.select()` query.
