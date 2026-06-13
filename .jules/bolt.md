## 2025-02-14 - Optimize Chained Array Iterations
**Learning:** In Next.js API routes handling large data arrays, chaining multiple `.filter()` and `.forEach()` calls can significantly slow down performance due to O(N) overhead per chained method. Additionally, repeatedly parsing identical date strings inside iterations causes severe memory and CPU blocking.
**Action:** Always combine operations into a single-pass `for` loop to accumulate multiple statistics and execute date parsing logic only once per loop iteration.
