## 2024-05-16 - SSRF in test-api Route
**Vulnerability:** The `/api/test-api` route accepted arbitrary URLs via a POST request body and fetched them server-side without any authentication checks, creating a Server-Side Request Forgery (SSRF) and open proxy risk.
**Learning:** This existed because the route is likely a development or admin tool meant for testing external APIs, but it was left completely exposed without using the standard `securedHandler` middleware applied to other sensitive routes.
**Prevention:** All API routes that perform server-side actions, especially outbound network requests or database mutations, must be wrapped in `securedHandler` and enforce `{ adminOnly: true }` if they are intended as administrative tools.
