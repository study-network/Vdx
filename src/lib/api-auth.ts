import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { checkRateLimit, getRateLimitIdentifier, API_RATE_LIMIT } from './rate-limiter';
import * as crypto from 'crypto';

const API_KEY = process.env.API_SECRET_KEY || '';

/**
 * Securely compare two strings to prevent timing attacks.
 */
export function secureCompare(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase());

/**
 * Validate API key from request headers.
 * Returns true if valid, false otherwise.
 */
export function isApiKeyValid(request: Request): boolean {
  if (process.env.NODE_ENV === 'development' && !API_KEY) return true;
  if (!API_KEY) return false; // Fail safe: if no key is configured, no key is valid
  const key = request.headers.get('x-api-key');
  return !!key && secureCompare(key, API_KEY);
}

/**
 * Verify if the request comes from an authorized admin session.
 */
export async function isAdminSession(): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    
    // Attempt to get token from standard Supabase cookie names
    const authToken = cookieStore.get('sb-auth-token')?.value
      || cookieStore.get(`sb-${SUPABASE_URL.split('//')[1]?.split('.')[0]}-auth-token`)?.value;

    if (!authToken) return false;

    const { data: { user }, error } = await supabase.auth.getUser(authToken);
    if (error || !user) return false;

    const userEmail = user.email?.toLowerCase();
    if (!userEmail || ADMIN_EMAILS.length === 0 || (ADMIN_EMAILS.length === 1 && ADMIN_EMAILS[0] === '')) {
      return false;
    }
    return ADMIN_EMAILS.includes(userEmail);
  } catch (_error) {
    return false;
  }
}

/**
 * Apply rate limiting based on IP.
 * Returns null if allowed, or a 429 response if rate limited.
 */
export function applyRateLimit(
  request: Request,
  config = API_RATE_LIMIT
): NextResponse | null {
  const identifier = getRateLimitIdentifier(request);
  const result = checkRateLimit(identifier, config);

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
 */
export function sanitize(input: string | null | undefined, maxLength = 500): string {
  if (!input) return '';
  return input
    .replace(/<[^>]*>?/gm, '')       // Strip HTML tags
    .replace(/[<>"'`;(){}[\]\\]/g, '') // Remove dangerous chars
    .replace(/javascript:/gi, '')    // Block javascript: pseudo-protocol
    .replace(/on\w+\s*=/gi, '')      // Block inline event handlers
    .trim()
    .substring(0, maxLength);
}

/**
 * Sanitize a query parameter value
 */
export function sanitizeParam(value: string | null): string {
  if (!value) return '';
  return value
    .replace(/<script[^>]*>.*?<\/script>/gi, '')
    .replace(/<[^>]*>?/gm, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/[<>"'`;()]/g, '')      // Added more character stripping for params
    .trim()
    .substring(0, 2000);
}

/**
 * Standard secured API handler wrapper.
 * Validates API key OR Admin Session + applies rate limiting.
 */
export async function securedHandler(
  request: Request,
  handler: () => Promise<NextResponse>,
  options: { rateConfig?: typeof API_RATE_LIMIT; adminOnly?: boolean } = {}
): Promise<NextResponse> {
  // 1. Rate limit
  const rateLimitError = applyRateLimit(request, options.rateConfig);
  if (rateLimitError) return rateLimitError;

  // 2. Authentication
  const hasValidApiKey = isApiKeyValid(request);
  const hasValidAdminSession = await isAdminSession();

  const isAuthorized = options.adminOnly 
    ? hasValidAdminSession 
    : (hasValidApiKey || hasValidAdminSession);

  if (!isAuthorized) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized. Valid API Key or Admin session required.' },
      { status: 401 }
    );
  }

  // 3. Run handler
  try {
    return await handler();
  } catch (error: unknown) {
    return handleError(error);
  }
}

/**
 * Centralized error handler for API routes.
 * Logs full error server-side, but hides details from client in production.
 */
export function handleError(error: unknown): NextResponse {
  const err = error instanceof Error ? error : new Error(String(error));
  const message = err.message || 'Unknown error';
  const stack = err.stack || '';

  console.error('[API Error]', {
    message,
    stack,
    timestamp: new Date().toISOString(),
  });

  const response: Record<string, unknown> = {
    success: false,
    error: 'Internal server error',
  };

  // Do not expose detailed error info to client, even in development.
  // The error has already been logged to the server console.

  return NextResponse.json(response, { status: 500 });
}
