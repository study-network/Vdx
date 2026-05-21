## 2024-05-21 - [API Key Timing Attack Vulnerability]
**Vulnerability:** API key verification used standard string equality (`===` / `!==`), which is susceptible to timing attacks, allowing character-by-character guessing of the key.
**Learning:** The simple string equality operator short-circuits upon the first mismatched character, creating a measurable difference in execution time.
**Prevention:** Always use a constant-time comparison function, such as `crypto.timingSafeEqual`, wrapped safely to handle length mismatches, when comparing secrets like API keys or passwords.
