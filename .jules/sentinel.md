## 2024-05-14 - Removed Client-Side Debug Info Exposure
**Vulnerability:** The application was conditionally exposing sensitive debug information (including request URLs, headers, bodies, and stack traces) to the client in API responses when `process.env.NODE_ENV === 'development'`.
**Learning:** Conditionally exposing detailed debug information based on environment variables is a risk, as environment misconfigurations can lead to severe data leaks in production or staging environments.
**Prevention:** Always log detailed debug information server-side (e.g., using `console.error`) and never include it in the response payload sent to the client, regardless of the environment. The client should only receive generic error messages (e.g., "Internal server error").
## 2024-05-30 - Prevent Timing Attacks on API Key Validation
**Vulnerability:** API key validation across various endpoints (`isApiKeyValid`, `pw-batches`, `sw-proxy`) was using standard string equality (`===` or `!==`). This is susceptible to timing attacks, where an attacker can deduce the API key character-by-character based on the time the comparison takes to return false.
**Learning:** Standard string equality operators short-circuit on the first mismatched character. This small timing difference can be measured over a network to exploit secrets.
**Prevention:** Always use a constant-time comparison algorithm, such as `crypto.timingSafeEqual` in Node.js, when comparing secrets like API keys or tokens. A reusable `secureCompare` function was added to `src/lib/api-auth.ts` to enforce this.
## 2024-05-31 - Prevent Predictable Token Generation with Cryptographically Secure Randomness
**Vulnerability:** `Math.random()` was being used to generate study group invite codes (`generateInviteCode`). `Math.random()` is a pseudo-random number generator that is not cryptographically secure, meaning its outputs can be predicted if enough values are observed.
**Learning:** Using `Math.random()` to generate any form of token, secret, or ID intended for security purposes (like an invite code granting access to private groups) introduces a risk of prediction attacks.
**Prevention:** Always use a cryptographically secure random number generator (CSPRNG) like `crypto.randomInt()` or `crypto.randomBytes()` in Node.js for generating tokens, invite codes, or secrets to ensure unpredictability.
