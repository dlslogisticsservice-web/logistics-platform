import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Normalize accidental duplicate admin prefix: /admin/admin/* -> /admin/*
  if (pathname.startsWith('/admin/admin')) {
    const normalizedPath = pathname.replace('/admin/admin', '/admin');
    const normalizedUrl = request.nextUrl.clone();
    normalizedUrl.pathname = normalizedPath;
    normalizedUrl.search = search;
    return NextResponse.redirect(normalizedUrl);
  }

  // Keep admin/admin-api paths passing through without auth checks (temporary).
  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};