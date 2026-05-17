## 2024-05-14 - Removed Client-Side Debug Info Exposure
**Vulnerability:** The application was conditionally exposing sensitive debug information (including request URLs, headers, bodies, and stack traces) to the client in API responses when `process.env.NODE_ENV === 'development'`.
**Learning:** Conditionally exposing detailed debug information based on environment variables is a risk, as environment misconfigurations can lead to severe data leaks in production or staging environments.
**Prevention:** Always log detailed debug information server-side (e.g., using `console.error`) and never include it in the response payload sent to the client, regardless of the environment. The client should only receive generic error messages (e.g., "Internal server error").

## 2024-10-24 - Removed Hardcoded Bearer Tokens in Proxy API
**Vulnerability:** The application contained hardcoded Bearer tokens and authorization headers within a fallback configuration map (`FALLBACK_APP_CONFIGS`) in `src/app/api/proxy/route.ts`.
**Learning:** Hardcoding active session tokens or long-lived authentication tokens within source code poses a critical security risk. If the repository is exposed or compromised, attackers can use these tokens to impersonate users, bypass authentication, and access sensitive downstream services or data. These specific tokens were JWTs with embedded user IDs and device IDs.
**Prevention:** Never commit API keys, Bearer tokens, or passwords directly in the source code. Always use environment variables, secure secret managers, or proper dynamic authentication flows to manage and inject credentials at runtime.
