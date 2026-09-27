import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Route prefixes that require a signed-in user.
// Add to this list as you add pages — do not scatter `if (!user)` checks
// across layouts and hope you caught them all.
const PROTECTED_PREFIXES = ['/dashboard', '/settings', '/billing'];
export async function middleware(request: NextRequest) {
  // `response` is reassigned inside the cookie adapter below, because
  // NextResponse.next() returns a fresh object each time we need to attach
  // refreshed session cookies.
  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let isAuthenticated = false;

  // Missing config is a real possibility on a fresh clone (no .env.local yet).
  // Skipping the refresh instead of crashing keeps the app bootable and lets
  // the buyer see the login page — which is where they'll notice the problem.
  if (supabaseUrl && supabaseAnonKey) {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        // Writing to both the request (so the handler below sees the fresh
        // token) and the response (so the browser gets it) is what makes the
        // session actually persist. Missing either one and you get an infinite
        // re-login loop.
        //
        // `options` is `any` on purpose: @supabase/ssr hands us its own
        // CookieOptions shape and Next's cookie jar wants ResponseCookie.
        // The two overlap in practice but not in the type definitions, and
        // this adapter is a pass-through — there is nothing to get wrong here.
        set(name: string, value: string, options: any) {
          request.cookies.set({ name, value, ...options });
          response = NextResponse.next({
            request: { headers: request.headers },
          });
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: any) {
          request.cookies.set({ name, value: '', ...options });
          response = NextResponse.next({
            request: { headers: request.headers },
          });
          response.cookies.set({ name, value: '', ...options });
        },
      },
    });

    // This is the refresh. It validates the cookie against Supabase and
    // writes a new one when the old is close to expiry. It must run on every
    // request — skipping it is how sessions mysteriously die mid-session.
    const {
      data: { user },
    } = await supabase.auth.getUser();

    isAuthenticated = Boolean(user);
  }

  const { pathname } = request.nextUrl;
  // `/` is the onboarding hub and is protected too. It cannot live in
  // PROTECTED_PREFIXES — `startsWith('/')` is every route in the app.
  const isProtected =
    pathname === '/' ||
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

  if (!isAuthenticated && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    // Carry the destination so login can send them back where they were
    // headed instead of dumping everyone on the onboarding hub.
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  // Signed-in users have no business staring at the login form. They land on
  // the onboarding hub, which is the one page that answers "what now?".
  if (isAuthenticated && (pathname === '/login' || pathname === '/signup')) {
    const url = request.nextUrl.clone();
    url.pathname = '/';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  // Runs on every page but static assets. This matcher is load-bearing:
  // narrow it and the session stops refreshing on those paths.
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
