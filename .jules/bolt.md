## 2025-05-19 - [Consolidating Sequential Queries]
**Learning:** Sequential `await` calls to Supabase in a single route handler (like fetching overview statistics) create a network waterfall, significantly impacting Time To First Byte (TTFB). Since these queries are independent, they can safely be batched.
**Action:** When optimizing data-heavy routes, always group independent Supabase `from().select()` queries into a single `Promise.all` array to execute them concurrently and eliminate unnecessary sequential latency.
