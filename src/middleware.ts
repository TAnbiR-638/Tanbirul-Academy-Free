import { NextResponse, type NextRequest } from 'next/server';

const AUTH_COOKIE = 'ta_token';

/** Areas that make no sense without an account. */
const PROTECTED_PREFIXES = [
  '/dashboard',
  '/my-courses',
  '/my-results',
  '/learn',
  '/manage',
  '/admin',
];

/**
 * A cheap first gate: bounce signed-out visitors to /login before a protected
 * page even renders, and keep signed-in users off the auth forms.
 *
 * It only checks whether a token cookie exists - it cannot read roles, and it is
 * not the security boundary. Every page re-checks the role server-side and every
 * API route enforces the permission matrix.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasToken = Boolean(request.cookies.get(AUTH_COOKIE)?.value);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !hasToken) {
    const login = new URL('/login', request.url);
    login.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(login);
  }

  // Sent here by requireUser(): the token was refused (expired, account deleted).
  if (hasToken && pathname === '/login' && request.nextUrl.searchParams.has('expired')) {
    const response = NextResponse.next();
    response.cookies.delete(AUTH_COOKIE);
    return response;
  }

  if (hasToken && (pathname === '/login' || pathname === '/register')) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/my-courses/:path*',
    '/my-results/:path*',
    '/learn/:path*',
    '/manage/:path*',
    '/admin/:path*',
    '/login',
    '/register',
  ],
};
