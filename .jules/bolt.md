## 2026-06-22 - Pre-computing variables before filtering large static arrays
**Learning:** Re-parsing static search variables inside `Array.prototype.filter` operations on large static datasets causes severe redundant computation overhead.
**Action:** Always pre-compute invariant variables (like parsed search terms or lowercased strings) outside the filter loop to prevent unnecessary CPU overhead and memory allocation.
