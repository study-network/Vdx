import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Routes that don't require admin auth
const PUBLIC_ROUTES = ['/login', '/api/'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // API routes: add security headers + CORS (auth handled per-route by securedHandler)
  if (pathname.startsWith('/api/')) {
    // CORS — allow from app and admin panel origins
    const origin = request.headers.get('origin') || '';
    const allowedOrigins = [
      process.env.NEXT_PUBLIC_APP_URL || '',
      'http://localhost:3000',
      'http://localhost:8080',
      'http://127.0.0.1:8080',
    ].filter(Boolean);

    const isAllowed = allowedOrigins.includes(origin) || !origin;
    const corsHeaders: Record<string, string> = {};
    if (isAllowed) {
      corsHeaders['Access-Control-Allow-Origin'] = origin || '*';
      corsHeaders['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, PATCH, OPTIONS';
      corsHeaders['Access-Control-Allow-Headers'] = 'Content-Type, x-api-key, X-Anon-Id, Authorization, Accept, X-CSRF-Token, X-Requested-With';
      corsHeaders['Access-Control-Allow-Credentials'] = 'true';
      corsHeaders['Access-Control-Max-Age'] = '86400';
    }

    // Handle preflight OPTIONS requests — must return 200 with CORS headers
    if (request.method === 'OPTIONS') {
      return new NextResponse(null, { status: 200, headers: corsHeaders });
    }

    const response = NextResponse.next();
    // Security headers
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-XSS-Protection', '1; mode=block');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

    // Apply CORS headers to actual response
    for (const [key, value] of Object.entries(corsHeaders)) {
      response.headers.set(key, value);
    }

    return response;
  }

  // Skip auth for login page
  if (pathname === '/login') {
    return NextResponse.next();
  }

  // Admin panel pages: check Supabase auth cookie
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    console.error('[Auth] Supabase environment variables are missing. Blocking access for safety.');
    return NextResponse.redirect(new URL('/login?error=unconfigured', request.url));
  }

  // Check for auth token in cookie
  const authToken = request.cookies.get('sb-auth-token')?.value
    || request.cookies.get(`sb-${supabaseUrl.split('//')[1]?.split('.')[0]}-auth-token`)?.value;

  if (!authToken) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Verify the token with Supabase
  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { data: { user }, error } = await supabase.auth.getUser(authToken);

    if (error || !user) {
      return NextResponse.redirect(new URL('/login', request.url));
    }

    // Check if user's email is in the admin whitelist
    const adminEmailsRaw = process.env.ADMIN_EMAILS || '';
    if (!adminEmailsRaw) {
      console.error('[Auth] ADMIN_EMAILS environment variable is not set. Blocking access for safety.');
      return NextResponse.redirect(new URL('/login?error=unconfigured', request.url));
    }

    const adminEmails = adminEmailsRaw.split(',').map(e => e.trim().toLowerCase());
    const userEmail = user.email?.toLowerCase() || '';

    if (!adminEmails.includes(userEmail)) {
      console.warn(`[Auth] Unauthorized access attempt by ${userEmail}`);
      return NextResponse.redirect(new URL('/login?error=unauthorized', request.url));
    }
  } catch {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Match all routes except static files
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
