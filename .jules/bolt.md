## 2026-06-06 - Optimize Array Iterations in API Routes
**Learning:** In Next.js API routes, chaining multiple array iterations (like `.filter` or `.forEach`) and redundantly parsing Dates on large datasets causes severe performance overhead. We should use a single-pass `for` loop to accumulate counts and perform calculations simultaneously for optimal Node.js performance.
**Action:** Avoid array iteration chains on large datasets in API routes and consolidate operations into a single loop.
