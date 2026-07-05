## 2024-07-05 - Optimize static JSON array filtering
**Learning:** In-memory filtering of large static arrays (~10k items) suffers massive performance overhead if operations like string `.split()`, `.filter()`, and eager template literal concatenations happen inside the `.filter()` callback.
**Action:** Pre-compute invariant variables (like parsed search terms arrays) outside the loop, and use lazy evaluation for string matching to avoid unnecessary memory allocation per item.
