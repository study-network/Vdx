## 2024-05-16 - Remove redundant unpaginated query for counting records
**Learning:** In Next.js server components/API routes accessing Supabase, sometimes there's a pattern of fetching an entire table (`select('id')` without limit) just to count records for `totalKeys`. This is a hidden N+1 equivalent causing massive memory overhead as tables grow.
**Action:** Always verify if a paginated query returning `{ count: 'exact' }` already provides the necessary total count. Use the existing count rather than issuing a second boundless query.
