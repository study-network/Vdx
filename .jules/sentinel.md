## 2024-05-14 - Removed Client-Side Debug Info Exposure
**Vulnerability:** The application was conditionally exposing sensitive debug information (including request URLs, headers, bodies, and stack traces) to the client in API responses when `process.env.NODE_ENV === 'development'`.
**Learning:** Conditionally exposing detailed debug information based on environment variables is a risk, as environment misconfigurations can lead to severe data leaks in production or staging environments.
**Prevention:** Always log detailed debug information server-side (e.g., using `console.error`) and never include it in the response payload sent to the client, regardless of the environment. The client should only receive generic error messages (e.g., "Internal server error").
## 2024-05-15 - Hardcoded API Secret Removal
**Vulnerability:** A hardcoded `client_secret` ("KjPXuAVfC5xbmgreETNMaL7z") was found in `src/lib/upstream.ts` used during API token refresh requests to `api.penpencil.co`.
**Learning:** Hardcoding secrets directly in source code exposes credentials to anyone with read access to the repository, leading to potential unauthorized access or API abuse.
**Prevention:** All API secrets, keys, and credentials must be injected via environment variables (e.g., `process.env.PW_CLIENT_SECRET`) instead of hardcoding them in files.
