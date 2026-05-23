## 2024-05-14 - Removed Client-Side Debug Info Exposure
**Vulnerability:** The application was conditionally exposing sensitive debug information (including request URLs, headers, bodies, and stack traces) to the client in API responses when `process.env.NODE_ENV === 'development'`.
**Learning:** Conditionally exposing detailed debug information based on environment variables is a risk, as environment misconfigurations can lead to severe data leaks in production or staging environments.
**Prevention:** Always log detailed debug information server-side (e.g., using `console.error`) and never include it in the response payload sent to the client, regardless of the environment. The client should only receive generic error messages (e.g., "Internal server error").
## 2024-05-24 - Timing Attacks on API Key Validation
**Vulnerability:** Direct string comparison (`===` and `!==`) used for validating `x-api-key` against `API_SECRET_KEY`.
**Learning:** Using simple equality operators for sensitive strings allows timing attacks, where an attacker can guess the key byte-by-byte based on response times.
**Prevention:** Always use a constant-time comparison function, like `crypto.timingSafeEqual`, verifying buffer lengths first to avoid throwing errors. Ensure inputs are valid strings.
