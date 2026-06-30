import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import { checkRateLimit, getRateLimitIdentifier, API_RATE_LIMIT } from './rate-limiter';
import { supabaseAdmin } from './supabase-admin';

const API_KEY = process.env.API_SECRET_KEY || '';
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').map(e => e.trim().toLowerCase());

/**
 * Safely compare two strings in constant time to prevent timing attacks.
 */
export function secureCompare(a: string | null | undefined, b: string | null | undefined): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Validate API key from request headers.
 * Returns true if valid, false otherwise.
 */
export function isApiKeyValid(request: Request): boolean {
  if (process.env.NODE_ENV === 'development' && !API_KEY) return true;
  if (!API_KEY) return false; // Fail safe: if no key is configured, no key is valid
  const key = request.headers.get('x-api-key');
  return secureCompare(key, API_KEY);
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
  } catch (error) {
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
  handler: (user?: any) => Promise<NextResponse>,
  options: { rateConfig?: typeof API_RATE_LIMIT; adminOnly?: boolean; requireVxToken?: boolean } = {}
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

  let dbUser: any = null;

  // 3. Optional VX Token Validation
  if (options.requireVxToken && !hasValidAdminSession) {
    const vxId = request.headers.get('x-vx-id');
    if (!vxId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. VX Token (x-vx-id) is required.' },
        { status: 401 }
      );
    }

    try {
      const { data: user, error } = await supabaseAdmin
        .from('users')
        .select('*')
        .eq('vx_token', vxId)
        .maybeSingle();

      if (error || !user) {
        return NextResponse.json(
          { success: false, error: 'Unauthorized. Invalid VX Token.' },
          { status: 401 }
        );
      }

      if (user.status === 'banned') {
        return NextResponse.json(
          { success: false, error: 'Suspended. Your account has been suspended/banned.' },
          { status: 403 }
        );
      }

      dbUser = user;
    } catch (err: any) {
      return NextResponse.json(
        { success: false, error: 'Authorization check failed.' },
        { status: 500 }
      );
    }
  }

  // 4. Run handler
  try {
    return await handler(dbUser);
  } catch (error: any) {
    return handleError(error);
  }
}

/**
 * Centralized error handler for API routes.
 * Logs full error server-side, but hides details from client in production.
 */
export function handleError(error: any): NextResponse {
  const message = error.message || 'Unknown error';
  const stack = error.stack || '';

  console.error('[API Error]', {
    message,
    stack,
    timestamp: new Date().toISOString(),
  });

  const response: any = {
    success: false,
    error: 'Internal server error',
  };

  // Do not expose detailed error info to client, even in development.
  // The error has already been logged to the server console.

  return NextResponse.json(response, { status: 500 });
}
