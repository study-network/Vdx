
## 2026-06-15 - Prevent Redundant String Parsing in Hot Loops
**Learning:** Parsing search strings (e.g., using split and filter) inside a loop that iterates over a large dataset (like 10,000+ items) causes severe performance degradation and redundant object allocations.
**Action:** Always parse and compute invariant variables once outside the loop and pass the pre-computed value to the filtering function.
