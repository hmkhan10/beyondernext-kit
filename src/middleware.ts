import { NextResponse, type NextRequest, type NextFetchEvent } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { isRateLimited, RATE_WINDOW_MS } from '@/lib/rate-limit';

const PROTECTED_PREFIXES = ['/dashboard', '/settings', '/billing'];

export async function middleware(request: NextRequest, event: NextFetchEvent) {
  // Brute-force brake on the auth entry points. Page loads and any other
  // request to these paths count against the same per-IP, per-route budget.
  const path = request.nextUrl.pathname;
  if (path === '/login' || path === '/signup') {
    // x-real-ip is written by the platform and cannot be spoofed the way a
    // client supplied X-Forwarded-For can, so prefer it and fall back only
    // for local dev, where neither header exists.
    const ip =
      request.headers.get('x-real-ip')?.trim() ||
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      'localhost';
    if (await isRateLimited(`${ip}:${path}`)) {
      return new NextResponse('Too many requests. Please try again later.', {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil(RATE_WINDOW_MS / 1000)) },
      });
    }
  }

  const provider = process.env.AUTH_PROVIDER ?? 'supabase';

  if (provider === 'clerk') {
    // Imported lazily on purpose: @clerk/nextjs decodes the publishable key
    // at module load, so a top-level import crashes every route when the key
    // is missing or still the .env.example placeholder. Supabase-only installs
    // must never evaluate this import.
    const { clerkMiddleware } = await import('@clerk/nextjs/server');
    const handler = clerkMiddleware(async (auth, req) => {
      const url = new URL(req.url);
      const pathname = url.pathname;
      const isProtected = PROTECTED_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      );
      if (isProtected) {
        await (auth as unknown as { protect: () => Promise<void> }).protect();
      }
      return NextResponse.next();
    });
    return handler(request, event);
  }

  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let isAuthenticated = false;

  if (supabaseUrl && supabaseAnonKey) {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: { path?: string; maxAge?: number; [key: string]: unknown }) {
          request.cookies.set({ name, value, ...options });
          response = NextResponse.next({ request: { headers: request.headers } });
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: { path?: string; maxAge?: number; [key: string]: unknown }) {
          request.cookies.set({ name, value: '', ...options });
          response = NextResponse.next({ request: { headers: request.headers } });
          response.cookies.set({ name, value: '', ...options });
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    isAuthenticated = Boolean(user);
  }

  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!isAuthenticated && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
