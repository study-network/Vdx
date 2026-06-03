## 2024-05-14 - Removed Client-Side Debug Info Exposure
**Vulnerability:** The application was conditionally exposing sensitive debug information (including request URLs, headers, bodies, and stack traces) to the client in API responses when `process.env.NODE_ENV === 'development'`.
**Learning:** Conditionally exposing detailed debug information based on environment variables is a risk, as environment misconfigurations can lead to severe data leaks in production or staging environments.
**Prevention:** Always log detailed debug information server-side (e.g., using `console.error`) and never include it in the response payload sent to the client, regardless of the environment. The client should only receive generic error messages (e.g., "Internal server error").
## 2024-05-30 - Prevent Timing Attacks on API Key Validation
**Vulnerability:** API key validation across various endpoints (`isApiKeyValid`, `pw-batches`, `sw-proxy`) was using standard string equality (`===` or `!==`). This is susceptible to timing attacks, where an attacker can deduce the API key character-by-character based on the time the comparison takes to return false.
**Learning:** Standard string equality operators short-circuit on the first mismatched character. This small timing difference can be measured over a network to exploit secrets.
**Prevention:** Always use a constant-time comparison algorithm, such as `crypto.timingSafeEqual` in Node.js, when comparing secrets like API keys or tokens. A reusable `secureCompare` function was added to `src/lib/api-auth.ts` to enforce this.
## 2026-06-03 - Hardcoded API Secret Extracted to Env
**Vulnerability:** A hardcoded API secret ('KjPXuAVfC5xbmgreETNMaL7z') for a 3rd party service (Penpencil) was found directly embedded in the `src/lib/upstream.ts` source file within `refreshGlobalPwToken()`.
**Learning:** Hardcoding secrets inside source files allows anyone with source code access to retrieve the tokens, potentially compromising external accounts or APIs.
**Prevention:** Always extract secrets to environment variables (e.g. `process.env.PW_CLIENT_SECRET`) and use `import.meta.env` or `process.env` to load them at runtime. Store placeholder variables in `.env.example` without real values.
