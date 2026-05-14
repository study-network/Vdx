import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { isApiKeyValid } from './api-auth';

// Mock the environment variables
const originalEnv = process.env;

describe('isApiKeyValid', () => {
  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    // Restore original env
    process.env = originalEnv;
  });

  it('should return true in development when no API_SECRET_KEY is set', () => {
    process.env.NODE_ENV = 'development';
    process.env.API_SECRET_KEY = '';

    const request = new Request('http://localhost', {
      headers: new Headers()
    });

    expect(isApiKeyValid(request)).toBe(true);
  });

  it('should return false in production when no API_SECRET_KEY is set', () => {
    process.env.NODE_ENV = 'production';
    process.env.API_SECRET_KEY = '';

    const request = new Request('http://localhost', {
      headers: new Headers()
    });

    expect(isApiKeyValid(request)).toBe(false);
  });

  it('should return false if request has no x-api-key header and API_SECRET_KEY is set', () => {
    process.env.NODE_ENV = 'production';
    process.env.API_SECRET_KEY = 'secret-key-123';

    const request = new Request('http://localhost', {
      headers: new Headers()
    });

    expect(isApiKeyValid(request)).toBe(false);
  });

  it('should return false if x-api-key does not match API_SECRET_KEY', () => {
    process.env.NODE_ENV = 'production';
    process.env.API_SECRET_KEY = 'secret-key-123';

    const request = new Request('http://localhost', {
      headers: new Headers({
        'x-api-key': 'wrong-key-456'
      })
    });

    expect(isApiKeyValid(request)).toBe(false);
  });

  it('should return true if x-api-key matches API_SECRET_KEY', () => {
    process.env.NODE_ENV = 'production';
    process.env.API_SECRET_KEY = 'secret-key-123';

    const request = new Request('http://localhost', {
      headers: new Headers({
        'x-api-key': 'secret-key-123'
      })
    });

    expect(isApiKeyValid(request)).toBe(true);
  });

  it('should return false if API_SECRET_KEY is empty string and header provides empty string', () => {
    process.env.NODE_ENV = 'production';
    process.env.API_SECRET_KEY = '';

    const request = new Request('http://localhost', {
      headers: new Headers({
        'x-api-key': ''
      })
    });

    expect(isApiKeyValid(request)).toBe(false);
  });
});
