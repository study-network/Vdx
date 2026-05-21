import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Routes that don't require admin auth
const PUBLIC_ROUTES = ['/login', '/api/'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // API routes: add security headers + CORS (auth handled per-route by securedHandler)
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    const origin = request.headers.get('origin') || '';
    const corsHeaders: Record<string, string> = {
      'Vary': 'Origin',
    };

    // Whitelist for specific origins that NEED credentials (like local admin panel)
    const credentialOrigins = [
      'http://localhost:3000',
      process.env.NEXT_PUBLIC_APP_URL || '',
    ].filter(Boolean);

    const isCredentialOrigin = origin && credentialOrigins.some(allowed => 
      origin === allowed || origin === allowed + '/'
    );

    // Be permissive for local development and our app
    const isLocalhost = origin.startsWith('http://localhost') || 
                       origin.startsWith('http://127.0.0.1') || 
                       origin === 'null';
    
    const allowedOrigins = [
      'https://vidya-x-application.vercel.app',
      ...credentialOrigins
    ];

    const isAllowed = isLocalhost || !origin || allowedOrigins.some(allowed => 
      origin === allowed || origin === allowed + '/'
    );

    if (isAllowed) {
      if (isCredentialOrigin) {
        corsHeaders['Access-Control-Allow-Origin'] = origin;
        corsHeaders['Access-Control-Allow-Credentials'] = 'true';
      } else {
        // For the Flutter app (which doesn't use cookies), be permissive
        // If origin is present, echo it back (standard for modern CORS)
        // If it's null (local file) or missing, use *
        corsHeaders['Access-Control-Allow-Origin'] = origin || '*';
      }

      corsHeaders['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, PATCH, OPTIONS';
      const reqHeaders = request.headers.get('access-control-request-headers');
      corsHeaders['Access-Control-Allow-Headers'] = reqHeaders || 'Content-Type, x-api-key, X-Anon-Id, Authorization, Accept, Origin, User-Agent, X-CSRF-Token, X-Requested-With, Access-Control-Request-Method, Access-Control-Request-Headers, Access-Control-Allow-Headers, x-client-info, x-supabase-auth, Range, client-id, client-type, client-version, x-sdk-version, randomid, audiocodeccapability, devicememory, devicestreamingtechnology, devicetype, drmcapability, frameratecapability, networktype, screenresolution, videocodeccapability';
      corsHeaders['Access-Control-Max-Age'] = '86400';
      corsHeaders['Access-Control-Expose-Headers'] = 'Content-Length, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After, Content-Range, Accept-Ranges';
    }

    // Handle preflight OPTIONS requests
    if (request.method === 'OPTIONS') {
      const response = new NextResponse(null, { status: 204, headers: corsHeaders });
      // Support for local network development
      response.headers.set('Access-Control-Allow-Private-Network', 'true');
      return response;
    }

    const response = NextResponse.next();
    // Security headers (standard best practices)
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-XSS-Protection', '1; mode=block');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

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
