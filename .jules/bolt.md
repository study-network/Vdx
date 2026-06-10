## 2024-05-24 - Single-pass logic for data aggregations
**Learning:** Chaining array methods (`.filter`, `.forEach`) and performing redundant logic (like parsing Dates multiple times per loop iteration) inside API routes causes significant CPU and memory overhead on large arrays (like an entire table of user session history).
**Action:** When performing multiple aggregations over the same dataset, refactor the logic into a single-pass `for` loop to optimize Node.js performance, accumulate counts efficiently, and instantiate heavy objects (like `Date`) only when strictly necessary.
