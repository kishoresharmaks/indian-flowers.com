import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { ADMIN_TOKEN_COOKIE, LEGACY_HOST_TOKEN_COOKIE } from '@/lib/adminConstants';

export function middleware(request: NextRequest) {
  const host = request.headers.get('host') || '';
  const forwardedHost = request.headers.get('x-forwarded-host') || '';
  const effectiveHost = (forwardedHost || host).split(',')[0].split(':')[0].trim().toLowerCase();
  const { pathname } = request.nextUrl;

  // Canonical www -> apex 301 redirect for safe GET/HEAD non-API requests
  if (
    effectiveHost === 'www.indian-flowers.com' &&
    (request.method === 'GET' || request.method === 'HEAD') &&
    !pathname.startsWith('/api/')
  ) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.protocol = 'https:';
    redirectUrl.hostname = 'indian-flowers.com';
    redirectUrl.port = '';
    return NextResponse.redirect(redirectUrl, 301);
  }

  // Block direct IP access (e.g., http://75.119.146.87)
  // Allow localhost / 127.0.0.1 for server-internal health checks
  const isDirectIp = /^(\d{1,3}\.){3}\d{1,3}(:\d+)?$/.test(host);
  if (isDirectIp && !host.startsWith('127.0.0.1') && !host.startsWith('localhost')) {
    return new NextResponse('Direct IP access is not allowed. Please visit https://indian-flowers.com', {
      status: 403,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  // Protect all /admin routes except /admin/login
  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    const adminToken =
      request.cookies.get(ADMIN_TOKEN_COOKIE)?.value ||
      request.cookies.get(LEGACY_HOST_TOKEN_COOKIE)?.value;

    if (!adminToken) {
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('from', `${pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
