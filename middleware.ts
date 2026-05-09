import { NextRequest, NextResponse } from 'next/server';

function parseString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function decodeSessionCookie(raw: string): Record<string, unknown> | null {
  try {
    const normalized = raw.replace(/-/g, '+').replace(/_/g, '/');
    const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const decoded = atob(`${normalized}${padding}`);
    const parsed = JSON.parse(decoded) as Record<string, unknown>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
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
    ?? 'default-org-id';
}

function getDevFallbackTenantId(): string | null {
  if (process.env.NODE_ENV === 'production') return null;
  return parseString(process.env.DEV_FALLBACK_TENANT_ID)
    ?? parseString(process.env.DEFAULT_TENANT_ID)
    ?? null;
}

export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);

  const existingTenant = parseString(headers.get('x-tenant-id'));
  const existingOrganization = parseString(headers.get('x-organization-id'));

  if (!existingTenant || !existingOrganization) {
    const rawSession = request.cookies.get('saas_session')?.value;
    const parsedSession = rawSession ? decodeSessionCookie(rawSession) : null;
    const fallbackOrganizationId = getDevFallbackOrganizationId();
    const fallbackTenantId = getDevFallbackTenantId();

    const tenantId = existingTenant ?? resolveTenantId(parsedSession) ?? fallbackTenantId;
    const organizationId = existingOrganization
      ?? resolveOrganizationId(parsedSession)
      ?? fallbackOrganizationId
      ?? tenantId;

    if (!parsedSession && process.env.NODE_ENV !== 'production') {
      console.warn('[Middleware] No session cookie found. Using development tenant fallback headers when available.');
    }

    if (tenantId && !existingTenant) {
      headers.set('x-tenant-id', tenantId);
    }

    if (organizationId && !existingOrganization) {
      headers.set('x-organization-id', organizationId);
    }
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
