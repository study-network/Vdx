## 2025-05-15 - Hardening Auth and Information Disclosure

**Vulnerability:** Several security gaps were identified:
1. **API Key Bypass:** Missing `API_SECRET_KEY` env var allowed any request without an `x-api-key` header to be authorized.
2. **Admin Auth Bypass:** Empty `ADMIN_EMAILS` env var could potentially grant admin access to users with empty email fields.
3. **Information Disclosure:** Proxy error responses leaked upstream request details (URLs, headers, bodies) which could contain secrets.
4. **Hardcoded Secrets:** Firebase API key was hardcoded in the source code.
5. **Weak Sanitization:** XSS protection was using overly simplistic regex patterns.

**Learning:** "Fail-open" logic in security checks (returning `true` or a default state if configuration is missing) is a common pattern that leads to critical vulnerabilities when environments are misconfigured.

**Prevention:** Always implement "fail-secure" logic. Ensure that authentication and authorization checks default to "denied" if environment variables or configurations are missing. Restrict sensitive debug information to development environments only.
