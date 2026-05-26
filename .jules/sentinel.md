## 2024-05-14 - Removed Client-Side Debug Info Exposure
**Vulnerability:** The application was conditionally exposing sensitive debug information (including request URLs, headers, bodies, and stack traces) to the client in API responses when `process.env.NODE_ENV === 'development'`.
**Learning:** Conditionally exposing detailed debug information based on environment variables is a risk, as environment misconfigurations can lead to severe data leaks in production or staging environments.
**Prevention:** Always log detailed debug information server-side (e.g., using `console.error`) and never include it in the response payload sent to the client, regardless of the environment. The client should only receive generic error messages (e.g., "Internal server error").

## 2024-05-26 - Timing Attacks in API Key Validation
**Vulnerability:** Direct string comparison (`===` or `!==`) was being used for API key validation. This exposes the validation logic to timing attacks, where an attacker can deduce the API key by measuring the time it takes for the server to reject incorrect keys (since the comparison stops at the first mismatched character).
**Learning:** Security-sensitive string comparisons, such as checking API keys, tokens, or passwords, must use constant-time comparison methods to prevent attackers from inferring the expected value.
**Prevention:** Always use `crypto.timingSafeEqual` (wrapped in a helper like `secureCompare` that handles type and length checks safely) for validating secrets, keys, or tokens.
