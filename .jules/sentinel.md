## 2025-05-15 - Centralized Error Handling & Security Hardening
**Vulnerability:** Detailed error messages were leaking internal system information (stack traces, raw DB errors) to end-users. Additionally, several auth and sanitization gaps were present.
**Learning:** Returning `error.message` directly from API handlers is a high-risk pattern for information disclosure.
**Prevention:** Use a centralized `handleError` utility that maps internal errors to safe, generic client responses while preserving detailed logs on the server. Implement 'fail-secure' logic for all auth checks.
