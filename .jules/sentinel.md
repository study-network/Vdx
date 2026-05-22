## 2024-05-14 - Removed Client-Side Debug Info Exposure
**Vulnerability:** The application was conditionally exposing sensitive debug information (including request URLs, headers, bodies, and stack traces) to the client in API responses when `process.env.NODE_ENV === 'development'`.
**Learning:** Conditionally exposing detailed debug information based on environment variables is a risk, as environment misconfigurations can lead to severe data leaks in production or staging environments.
**Prevention:** Always log detailed debug information server-side (e.g., using `console.error`) and never include it in the response payload sent to the client, regardless of the environment. The client should only receive generic error messages (e.g., "Internal server error").

## 2026-05-22 - Prevent Timing Attacks in API Key Validation
**Vulnerability:** API key validations in `src/lib/api-auth.ts`, `src/app/api/pw-batches/route.ts`, and `src/app/api/sw-proxy/route.ts` used simple equality (`===` or `!==`) comparisons, making the application susceptible to timing attacks.
**Learning:** Standard string comparisons stop at the first differing character, revealing the time taken to evaluate the comparison. This can be exploited by an attacker to guess the API key character by character by measuring the response time.
**Prevention:** Use a constant-time string comparison function like `crypto.timingSafeEqual` for sensitive strings (like passwords, tokens, API keys) so the response time is always the same regardless of character matches.
