/**
 * withAuth – centralised route-level authentication & tenant-isolation guard.
 *
 * Usage:
 *   export const GET = withAuth(async (req, ctx) => { ... });
 *   export const POST = withAuth(async (req, ctx) => { ... }, { requireRole: 'SUPER_ADMIN' });
 *
 * ctx.session  – verified AppSession (user is never null inside the handler)
 * ctx.tenantId – string | null  (always scoped to the authenticated user)
 * ctx.organizationId – string | null
 *
 * Development fallback remains available only when NODE_ENV !== 'production'.
 */

import { NextResponse } from 'next/server';
import { getServerSession, authOptions, type AppSession, type AppRole, normalizeAppRole } from '@/lib/auth';
import { getTenantContext } from '@/lib/tenant/context';

export type AuthContext = {
  session: AppSession & { user: NonNullable<AppSession['user']> };
  tenantId: string | null;
  organizationId: string | null;
};

type HandlerFn = (req: Request, ctx: AuthContext) => Promise<NextResponse | Response>;
type RouteHandlerFn = (req: Request, routeCtx: unknown, authCtx: AuthContext) => Promise<NextResponse | Response>;
type CompatibleHandlerFn = HandlerFn | RouteHandlerFn;

type WithAuthOptions = {
  /** If set, only users whose role matches are allowed through. */
  requireRole?: AppRole | AppRole[];
  /**
   * When true, the handler is allowed even when the resolved tenantId/organizationId
   * is null. Use only for endpoints that explicitly handle cross-tenant data.
   */
  allowNullTenant?: boolean;
  /**
   * When true, local development requests without an authenticated session may
   * still render if tenant context can be resolved from middleware headers.
   */
  allowDevFallback?: boolean;
};

const IS_DEV = process.env.NODE_ENV !== 'production';

function normalizeRequiredRoles(required?: AppRole | AppRole[]): AppRole[] {
  if (!required) return [];
  return (Array.isArray(required) ? required : [required])
    .map((role) => normalizeAppRole(role))
    .filter((role): role is AppRole => Boolean(role));
}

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
        role: 'SUPER_ADMIN',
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

function invokeHandler(
  handler: CompatibleHandlerFn,
  req: Request,
  routeCtx: unknown,
  authCtx: AuthContext
): Promise<NextResponse | Response> {
  // Backward-compatible call semantics:
  // - (req, authCtx)
  // - (req, routeCtx, authCtx)
  if (handler.length >= 3) {
    return (handler as RouteHandlerFn)(req, routeCtx, authCtx);
  }
  const mergedCtx = {
    ...(typeof routeCtx === 'object' && routeCtx !== null ? routeCtx as Record<string, unknown> : {}),
    ...authCtx,
  } as unknown as AuthContext;
  return (handler as HandlerFn)(req, mergedCtx);
}

export function withAuth(handler: CompatibleHandlerFn, options: WithAuthOptions = {}): (req: Request, routeCtx: unknown) => Promise<NextResponse | Response> {
  return async (req, outerCtx) => {
    let session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      if (IS_DEV) {
        console.warn('[withAuth] No auth session found – using dev fallback context. This bypass is DISABLED in production.');

        const allowedRoles = normalizeRequiredRoles(options.requireRole);
        if (allowedRoles.length) {
          return NextResponse.json(
            { success: false, message: 'Authentication required' },
            { status: 401 }
          );
        }

        session = buildDevFallbackCtx().session;
      } else {
        return NextResponse.json(
          { success: false, message: 'Authentication required' },
          { status: 401 }
        );
      }
    }

    const allowedRoles = normalizeRequiredRoles(options.requireRole);
    if (allowedRoles.length) {
      const role = normalizeAppRole(session.user.role);
      if (!role || (!allowedRoles.includes(role) && role !== 'SUPER_ADMIN')) {
        return NextResponse.json(
          { success: false, message: 'Insufficient permissions' },
          { status: 403 }
        );
      }
    }

    const tenantCtx = await getTenantContext(req);

    if (!options.allowNullTenant && !tenantCtx.tenantId && !tenantCtx.organizationId) {
      if (!IS_DEV) {
        return NextResponse.json(
          { success: false, message: 'Tenant context not found' },
          { status: 403 }
        );
      }

      console.warn('[withAuth] Tenant context missing – using dev fallback tenant.');
      const fallback = buildDevFallbackCtx();
      return invokeHandler(handler, req, outerCtx, {
        session: session as AuthContext['session'],
        tenantId: fallback.tenantId,
        organizationId: fallback.organizationId,
      });
    }

    const ctx: AuthContext = {
      session: session as AuthContext['session'],
      tenantId: tenantCtx.tenantId,
      organizationId: tenantCtx.organizationId,
    };

    return invokeHandler(handler, req, outerCtx, ctx);
  };
}
