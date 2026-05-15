## 2024-05-14 - Removed Client-Side Debug Info Exposure
**Vulnerability:** The application was conditionally exposing sensitive debug information (including request URLs, headers, bodies, and stack traces) to the client in API responses when `process.env.NODE_ENV === 'development'`.
**Learning:** Conditionally exposing detailed debug information based on environment variables is a risk, as environment misconfigurations can lead to severe data leaks in production or staging environments.
**Prevention:** Always log detailed debug information server-side (e.g., using `console.error`) and never include it in the response payload sent to the client, regardless of the environment. The client should only receive generic error messages (e.g., "Internal server error").

## 2026-05-15 - Fixed Error Detail Leakage in API Routes
**Vulnerability:** API routes were catching exceptions and directly returning `error.message` in the JSON response to the client (e.g. `NextResponse.json({ success: false, error: error.message }, { status: 500 })`). This exposes internal backend details, such as database schema info or stack traces.
**Learning:** Even when routes are wrapped in a higher-order handler or when writing public endpoints, raw error messages from caught exceptions should not be sent to the frontend.
**Prevention:** Use a centralized, secure error handler (like `handleError`) that logs the real error server-side and returns a generic "Internal server error" string to the client. Avoid catching errors just to return their raw `message` string; let a secure wrapper handle it or call the secure logger explicitly.
