import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from './lib/token';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const authHeader = request.headers.get('authorization');
  const cookieToken = request.cookies.get('zyvora_token')?.value;
  const rawToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : cookieToken;

  const session = rawToken ? await verifyToken(rawToken) : null;
  const role = session?.role || null;

  // Protected Admin Routes
  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    if (!session) {
      const url = request.nextUrl.clone();
      url.pathname = '/admin/login';
      url.searchParams.set('next', pathname);
      return NextResponse.redirect(url);
    }
    if (role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
      const url = request.nextUrl.clone();
      url.pathname = '/';
      url.searchParams.set('error', 'UnauthorizedAdminAccess');
      return NextResponse.redirect(url);
    }
  }

  // Protected Seller Routes
  if (
    pathname.startsWith('/seller') &&
    !pathname.startsWith('/seller/login') &&
    !pathname.startsWith('/seller/register')
  ) {
    if (!session) {
      const url = request.nextUrl.clone();
      url.pathname = '/seller/login';
      url.searchParams.set('next', pathname);
      return NextResponse.redirect(url);
    }
    if (role !== 'SELLER' && role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
      const url = request.nextUrl.clone();
      url.pathname = '/seller/register';
      return NextResponse.redirect(url);
    }
  }

  // Protected Customer Routes
  if (
    pathname.startsWith('/customer') &&
    !pathname.startsWith('/customer/login') &&
    !pathname.startsWith('/customer/register')
  ) {
    if (!session) {
      const url = request.nextUrl.clone();
      url.pathname = '/customer/login';
      url.searchParams.set('next', pathname);
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/seller/:path*', '/customer/:path*'],
};
