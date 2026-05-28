## 2024-05-14 - Removed Client-Side Debug Info Exposure
**Vulnerability:** The application was conditionally exposing sensitive debug information (including request URLs, headers, bodies, and stack traces) to the client in API responses when `process.env.NODE_ENV === 'development'`.
**Learning:** Conditionally exposing detailed debug information based on environment variables is a risk, as environment misconfigurations can lead to severe data leaks in production or staging environments.
**Prevention:** Always log detailed debug information server-side (e.g., using `console.error`) and never include it in the response payload sent to the client, regardless of the environment. The client should only receive generic error messages (e.g., "Internal server error").

## 2024-06-25 - Timing Attack in API Key Validation
**Vulnerability:** API key verification used standard string equality (`===` and `!==`), allowing an attacker to theoretically guess the expected key character-by-character through timing analysis.
**Learning:** Standard string comparisons stop at the first differing character, creating variable execution time depending on how much of the string matches.
**Prevention:** Always use `crypto.timingSafeEqual` (via a helper like `secureCompare`) for comparing secrets, ensuring the execution time is constant regardless of input similarity.
