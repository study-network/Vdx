## 2026-05-24 - Sequential API Queries Bottleneck
**Learning:** Discovered sequential database queries in `src/app/api/analytics-events/route.ts` where three independent Supabase calls (`crashData`, `screenRes`, `dailyRes`) were awaited one after another following an initial `Promise.all`. This causes unnecessary waterfall blocking and multiplies network latency.
**Action:** Always group independent Supabase queries into a single `Promise.all` batch to eliminate sequential blocking and minimize database round-trips.
