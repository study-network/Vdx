## 2025-05-18 - Single-Pass Processing for Array Aggregations
**Learning:** In Next.js API routes, chaining multiple array iterations (`.filter`, `.forEach`) and redundantly parsing `Date` objects on large datasets introduces unnecessary CPU overhead and slows down endpoints.
**Action:** Always prefer a single-pass `for` loop to accumulate counts and perform calculations simultaneously. Extract constants like `Date.now()` and time intervals outside the loop to avoid redundant object creation.
