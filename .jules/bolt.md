
## 2026-06-08 - Combine multiple array iterations in API routes
**Learning:** In Next.js API routes, chaining multiple array iterations (like .filter or .forEach) and redundant Date parsing on large datasets can cause performance overhead and memory bloat. A single-pass loop is more performant in Node.js.
**Action:** Use a single-pass `for` loop to accumulate counts and perform calculations simultaneously for optimal Node.js performance.
