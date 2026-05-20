## 2024-05-14 - Removed Client-Side Debug Info Exposure
**Vulnerability:** The application was conditionally exposing sensitive debug information (including request URLs, headers, bodies, and stack traces) to the client in API responses when `process.env.NODE_ENV === 'development'`.
**Learning:** Conditionally exposing detailed debug information based on environment variables is a risk, as environment misconfigurations can lead to severe data leaks in production or staging environments.
**Prevention:** Always log detailed debug information server-side (e.g., using `console.error`) and never include it in the response payload sent to the client, regardless of the environment. The client should only receive generic error messages (e.g., "Internal server error").

## 2024-05-20 - Timing Attack Vulnerability in API Key Validation
**Vulnerability:** The application used standard string equality (`===` or `!==`) to validate API keys across multiple routes (`src/lib/api-auth.ts`, `src/app/api/pw-batches/route.ts`, `src/app/api/sw-proxy/route.ts`).
**Learning:** Standard string comparisons bail out early on the first mismatched character, which allows an attacker to measure the exact response time and guess the secret key character by character (timing attack).
**Prevention:** Always use a constant-time comparison function, such as Node.js's `crypto.timingSafeEqual` (wrapped in a `secureCompare` helper), for validating any secrets, tokens, or API keys.
