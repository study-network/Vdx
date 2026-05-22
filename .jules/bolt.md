## 2024-05-18 - Avoid unbounded select queries for simple table counts
**Learning:** Using an unbounded `.select(column_name)` purely to compute the length of a table introduces critical performance bottlenecks (O(N) database scans) and severe memory overhead as datasets grow.
**Action:** When a table row count is needed, perform a paginated query with `{ count: 'exact' }` and reuse the returned `count` variable instead of executing an additional full-table select. This drastically reduces database load and prevents out-of-memory errors on the server.
