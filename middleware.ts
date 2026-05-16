import { NextRequest, NextResponse } from 'next/server';
import { verifySession, decodeLegacySession } from '@/lib/session';

function parseString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function resolveOrganizationId(data: Record<string, unknown> | null): string | null {
  if (!data) return null;
  return parseString(data.organizationId) ?? parseString(data.orgId) ?? null;
}

function resolveTenantId(data: Record<string, unknown> | null): string | null {
  if (!data) return null;
  return parseString(data.tenantId) ?? resolveOrganizationId(data);
}

function getDevFallbackOrganizationId(): string | null {
  if (process.env.NODE_ENV === 'production') return null;
  return parseString(process.env.DEV_FALLBACK_ORG_ID)
    ?? parseString(process.env.DEFAULT_ORGANIZATION_ID)
    ?? null;
}

function getDevFallbackTenantId(): string | null {
  if (process.env.NODE_ENV === 'production') return null;
  return parseString(process.env.DEV_FALLBACK_TENANT_ID)
    ?? parseString(process.env.DEFAULT_TENANT_ID)
    ?? null;
}

export async function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);

  const rawSession = request.cookies.get('saas_session')?.value;
  // Attempt HMAC-verified decode first; fall back to legacy unsigned decode
  // (legacy path will be removed once all active sessions have been refreshed)
  const parsedSession = rawSession
    ? (await verifySession(rawSession) ?? (process.env.NODE_ENV !== 'production' ? decodeLegacySession(rawSession) : null))
    : null;
  const sessionTenantId = resolveTenantId(parsedSession as Record<string, unknown> | null);
  const sessionOrganizationId = resolveOrganizationId(parsedSession as Record<string, unknown> | null);

  if (sessionTenantId) {
    headers.set('x-tenant-id', sessionTenantId);
  } else if (process.env.NODE_ENV === 'production') {
    headers.delete('x-tenant-id');
  }

  if (sessionOrganizationId) {
    headers.set('x-organization-id', sessionOrganizationId);
  } else if (process.env.NODE_ENV === 'production') {
    headers.delete('x-organization-id');
  }

  if (!parsedSession && process.env.NODE_ENV !== 'production') {
    const fallbackOrganizationId = getDevFallbackOrganizationId();
    const fallbackTenantId = getDevFallbackTenantId();

    if (fallbackTenantId && !headers.get('x-tenant-id')) {
      headers.set('x-tenant-id', fallbackTenantId);
    }

    if (fallbackOrganizationId && !headers.get('x-organization-id')) {
      headers.set('x-organization-id', fallbackOrganizationId);
    }

    console.warn('[Middleware] No session cookie found. Using development tenant fallback headers when available.');
  }

  return NextResponse.next({
    request: {
      headers,
    },
  });
}

export const config = {
  matcher: ['/api/:path*', '/admin/:path*', '/driver/:path*', '/track/:path*'],
};
