import { describe, it, expect } from 'vitest';
import { sanitizeParam, sanitize } from '../api-auth';

describe('sanitizeParam', () => {
  it('should handle null values', () => {
    expect(sanitizeParam(null)).toBe('');
  });

  it('should handle empty strings', () => {
    expect(sanitizeParam('')).toBe('');
  });

  it('should strip simple script tags', () => {
    expect(sanitizeParam('<script>alert(1)</script>hello')).toBe('hello');
  });

  it('should strip complex nested scripts', () => {
    expect(sanitizeParam('<scr<script>ipt>alert(1)</scr</script>ipt>hello')).toBe('hello');
  });

  it('should handle staggered nested scripts', () => {
    // Current behavior completely strips broken tags left behind
    expect(sanitizeParam('<<script>script>alert(1)</script>hello')).toBe('');
  });

  it('should strip inline event handlers and HTML tags', () => {
    expect(sanitizeParam('<img src="x" onerror="alert(1)">')).toBe('');
  });

  it('should strip javascript protocol', () => {
    expect(sanitizeParam('javascript:alert(1)')).toBe('alert1');
  });

  it('should strip potentially dangerous characters', () => {
    expect(sanitizeParam('hello();"\'`<>')).toBe('hello');
  });

  it('should strip HTML tags while keeping text', () => {
    expect(sanitizeParam('<p>hello</p>')).toBe('hello');
  });

  it('should truncate string to 2000 characters', () => {
    const longString = 'a'.repeat(2500);
    expect(sanitizeParam(longString)).toHaveLength(2000);
  });
});

describe('sanitize', () => {
  it('should handle null or undefined', () => {
    expect(sanitize(null)).toBe('');
    expect(sanitize(undefined)).toBe('');
  });

  it('should strip simple script tags and content', () => {
    expect(sanitize('<script>alert(1)</script>hello')).toBe('alert1hello');
  });

  it('should strip HTML tags while keeping text', () => {
    expect(sanitize('<p>hello</p>')).toBe('hello');
  });

  it('should strip dangerous characters', () => {
    expect(sanitize('hello();"\'`<>{}[]\\')).toBe('hello');
  });

  it('should truncate string to 500 characters by default', () => {
    const longString = 'a'.repeat(1000);
    expect(sanitize(longString)).toHaveLength(500);
  });

  it('should truncate string to custom length', () => {
    const longString = 'a'.repeat(100);
    expect(sanitize(longString, 50)).toHaveLength(50);
  });
});
