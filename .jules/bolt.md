## 2026-06-17 - Single-pass array iteration
**Learning:** In Next.js API routes, avoid chaining multiple array iterations (like .filter or .forEach) and redundant Date parsing on large datasets. This causes severe redundant computation overhead.
**Action:** Prefer a single-pass for loop to accumulate counts and perform calculations simultaneously for optimal Node.js performance.
