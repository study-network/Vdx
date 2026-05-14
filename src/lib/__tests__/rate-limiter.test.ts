import test, { describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import { checkRateLimit } from '../rate-limiter.ts';
import type { RateLimitConfig } from '../rate-limiter.ts';

// Need to mock Date.now
let originalDateNow: typeof Date.now;

describe('checkRateLimit', () => {
  beforeEach(() => {
    originalDateNow = Date.now;
  });

  afterEach(() => {
    Date.now = originalDateNow;
  });

  test('allows requests within limits', () => {
    const config: RateLimitConfig = { windowMs: 1000, maxRequests: 2 };
    const id = 'test_id_1';

    // First request
    const r1 = checkRateLimit(id, config);
    assert.strictEqual(r1.allowed, true);
    assert.strictEqual(r1.remaining, 1);

    // Second request
    const r2 = checkRateLimit(id, config);
    assert.strictEqual(r2.allowed, true);
    assert.strictEqual(r2.remaining, 0);

    // Third request (should be blocked)
    const r3 = checkRateLimit(id, config);
    assert.strictEqual(r3.allowed, false);
    assert.strictEqual(r3.remaining, 0);
  });

  test('allows requests after time expiration', () => {
    const config: RateLimitConfig = { windowMs: 1000, maxRequests: 1 };
    const id = 'test_id_2';

    let currentTime = 10000;
    Date.now = () => currentTime;

    // First request
    const r1 = checkRateLimit(id, config);
    assert.strictEqual(r1.allowed, true);
    assert.strictEqual(r1.remaining, 0);

    // Second request within window (blocked)
    const r2 = checkRateLimit(id, config);
    assert.strictEqual(r2.allowed, false);

    // Advance time beyond window
    currentTime += 1001;

    // Third request after window (allowed)
    const r3 = checkRateLimit(id, config);
    assert.strictEqual(r3.allowed, true);
    assert.strictEqual(r3.remaining, 0);
  });

  test('handles different identifiers independently', () => {
    const config: RateLimitConfig = { windowMs: 1000, maxRequests: 1 };
    const id1 = 'test_id_3';
    const id2 = 'test_id_4';

    const r1 = checkRateLimit(id1, config);
    assert.strictEqual(r1.allowed, true);

    const r2 = checkRateLimit(id1, config);
    assert.strictEqual(r2.allowed, false);

    // id2 should still be allowed
    const r3 = checkRateLimit(id2, config);
    assert.strictEqual(r3.allowed, true);
  });

  test('computes resetAt correctly', () => {
    const config: RateLimitConfig = { windowMs: 2000, maxRequests: 3 };
    const id = 'test_id_5';

    let currentTime = 50000;
    Date.now = () => currentTime;

    const r1 = checkRateLimit(id, config);
    assert.strictEqual(r1.resetAt, 52000);

    // Advance time slightly
    currentTime += 500;
    const r2 = checkRateLimit(id, config);
    // resetAt should remain the same (from the first request in the window)
    assert.strictEqual(r2.resetAt, 52000);
  });
});
