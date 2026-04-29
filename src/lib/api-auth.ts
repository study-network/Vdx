import { NextResponse } from 'next/server';
import { checkRateLimit, API_RATE_LIMIT, type RateLimitConfig } from './rate-limiter';

const API_KEY = process.env.API_SECRET_KEY || '';

/**
 * Validate API key from request headers.
 * Returns null if valid, or a NextResponse error if invalid.
 */
export function validateApiKey(request: Request): NextResponse | null {
  // Skip validation in development
  if (process.env.NODE_ENV === 'development' && !API_KEY) return null;

  const key = request.headers.get('x-api-key') || '';
  if (!key || key !== API_KEY) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }
  return null;
}

/**
 * Apply rate limiting based on IP.
 * Returns null if allowed, or a 429 response if rate limited.
 */
export function applyRateLimit(
  request: Request,
  config: RateLimitConfig = API_RATE_LIMIT
): NextResponse | null {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')
    || 'unknown';

  const result = checkRateLimit(ip, config);

  if (!result.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many requests. Please try again later.' },
      {
        status: 429,
        headers: {
          'Retry-After': Math.ceil((result.resetAt - Date.now()) / 1000).toString(),
          'X-RateLimit-Remaining': '0',
        },
      }
    );
  }
  return null;
}

/**
 * Sanitize a string to prevent XSS/injection.
 * Strips HTML tags and limits length.
 */
export function sanitize(input: string | null | undefined, maxLength = 500): string {
  if (!input) return '';
  return input
    .replace(/<[^>]*>/g, '')         // Strip HTML tags
    .replace(/[<>"'`;(){}]/g, '')    // Remove dangerous chars
    .trim()
    .substring(0, maxLength);
}

/**
 * Sanitize a query parameter value — lightweight, preserves URLs
 */
export function sanitizeParam(value: string | null): string {
  if (!value) return '';
  // Only block script injection attempts, preserve normal URL chars
  return value
    .replace(/<script[^>]*>.*?<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim()
    .substring(0, 2000);
}

/**
 * Standard secured API handler wrapper.
 * Validates API key + applies rate limiting before running the handler.
 */
export async function securedHandler(
  request: Request,
  handler: () => Promise<NextResponse>,
  rateConfig?: RateLimitConfig
): Promise<NextResponse> {
  // 1. Rate limit
  const rateLimitError = applyRateLimit(request, rateConfig);
  if (rateLimitError) return rateLimitError;

  // 2. API key
  const authError = validateApiKey(request);
  if (authError) return authError;

  // 3. Run handler
  try {
    return await handler();
  } catch (error: any) {
    console.error('[API Error]', error.message);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
