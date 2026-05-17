/**
 * withAuth ΓÇô centralised route-level authentication & tenant-isolation guard.
 *
 * Usage:
 *   export const GET = withAuth(async (req, ctx) => { ... });
 *   export const POST = withAuth(async (req, ctx) => { ... }, { requireRole: 'SUPER_ADMIN' });
 *
 * ctx.session  ΓÇô verified AppSession (user is never null inside the handler)
 * ctx.tenantId ΓÇô string | null  (always scoped to the authenticated user)
 * ctx.organizationId ΓÇô string | null
 *
 * Development fallback:
 *   When NODE_ENV !== 'production' and no session cookie exists, the request
 *   is allowed through with a dev-only tenant context derived from env vars
 *   (DEV_FALLBACK_TENANT_ID / DEV_FALLBACK_ORG_ID).  A console.warn is
 *   emitted so the gap is visible in logs.  Production always enforces auth.
 */

import { NextResponse } from 'next/server';
import { getServerSession, authOptions, type AppSession } from '@/lib/auth';
import { getTenantContext } from '@/lib/tenant/context';

export type AuthContext = {
  session: AppSession & { user: NonNullable<AppSession['user']> };
  tenantId: string | null;
  organizationId: string | null;
};

type HandlerFn = (req: Request, ctx: AuthContext) => Promise<NextResponse | Response>;

type WithAuthOptions = {
  /** If set, only users whose role matches are allowed through. */
  requireRole?: string;
  /**
   * When true, the handler is allowed even when the resolved tenantId/organizationId
   * is null.  Use only for endpoints that explicitly handle cross-tenant data
   * (e.g. super-admin endpoints that already verify SUPER_ADMIN role above).
   */
  allowNullTenant?: boolean;
}

const IS_DEV = process.env.NODE_ENV !== 'production';

/** Builds a minimal dev-fallback AuthContext from env vars. */
function buildDevFallbackCtx(): AuthContext {
  const orgId =
    process.env.DEV_FALLBACK_ORG_ID ??
    process.env.DEFAULT_ORGANIZATION_ID ??
    'default-org-id';
  const tenantId =
    process.env.DEV_FALLBACK_TENANT_ID ??
    process.env.DEFAULT_TENANT_ID ??
    null;

  return {
    session: {
      user: {
        id: 'dev-user',
        role: 'MERCHANT_ADMIN',
        email: null,
        name: 'Dev User',
        tenantId,
        organizationId: orgId,
      },
    },
    tenantId,
    organizationId: orgId,
  };
}

export function withAuth(handler: HandlerFn, options: WithAuthOptions = {}): HandlerFn {
  return async (req, _outerCtx) => {
    // ΓöÇΓöÇ 1. Verify session ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      // Development-only fallback: let the request through with a synthetic
      // tenant context so the UI stays functional while auth is being wired up.
      // Production always rejects unauthenticated requests.
      if (IS_DEV) {
        console.warn(
          '[withAuth] No auth session found ΓÇô using dev fallback context. ' +
          'This bypass is DISABLED in production.'
        );

        // Role-gated endpoints (e.g. super-admin) are never bypassed even in dev.
        if (options.requireRole) {
          return NextResponse.json(
            { success: false, message: 'Authentication required' },
            { status: 401 }
          );
        }

        return handler(req, buildDevFallbackCtx());
      }

      return NextResponse.json(
        { success: false, message: 'Authentication required' },
        { status: 401 }
      );
    }

    // ΓöÇΓöÇ 2. Role check (optional) ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ
    if (options.requireRole) {
      const role = session.user.role ?? '';
      if (role !== options.requireRole) {
        return NextResponse.json(
          { success: false, message: 'Insufficient permissions' },
          { status: 403 }
        );
      }
    }

    // ΓöÇΓöÇ 3. Resolve tenant from session (never trust client headers alone) ΓöÇΓöÇ
    //    getTenantContext reads session first, so the cookie is the source of
    //    truth; x-tenant-id/x-organization-id headers are only used when the
    //    session does not carry its own ids (dev fallback path).
    const tenantCtx = await getTenantContext(req);

    if (!options.allowNullTenant && !tenantCtx.tenantId && !tenantCtx.organizationId) {
      if (IS_DEV) {
        console.warn('[withAuth] Tenant context missing ΓÇô using dev fallback tenant.');
        const fallback = buildDevFallbackCtx();
        return handler(req, {
          session: session as AuthContext['session'],
          tenantId: fallback.tenantId,
          organizationId: fallback.organizationId,
        });
      }

      return NextResponse.json(
        { success: false, message: 'Tenant context not found' },
        { status: 403 }
      );
    }

    const ctx: AuthContext = {
      session: session as AuthContext['session'],
      tenantId: tenantCtx.tenantId,
      organizationId: tenantCtx.organizationId,
    };

    return handler(req, ctx);
  };
}
