import { cookies } from 'next/headers';
import { verifySession } from './session';

export type AppRole =
  | 'SUPER_ADMIN'
  | 'ORG_ADMIN'
  | 'WAREHOUSE_MANAGER'
  | 'DISPATCHER'
  | 'ACCOUNTANT'
  | 'DRIVER'
  | 'MERCHANT'
  | 'ADMIN'
  | 'MERCHANT_ADMIN';

const ROLE_ALIASES: Record<string, Exclude<AppRole, 'ADMIN' | 'MERCHANT_ADMIN'>> = {
  ADMIN: 'ORG_ADMIN',
  MERCHANT_ADMIN: 'ORG_ADMIN',
};

type AuthUser = {
  id?: string;
  email?: string | null;
  name?: string | null;
  role?: AppRole | null;
  tenantId?: string | null;
  organizationId?: string | null;
  orgId?: string | null;
};

type AuthJWT = {
  sub?: string;
  role?: AppRole | null;
  tenantId?: string | null;
  organizationId?: string | null;
  orgId?: string | null;
  [key: string]: unknown;
};

export type AppSession = {
  user?: {
    id: string;
    role?: AppRole | null;
    email?: string | null;
    name?: string | null;
    tenantId?: string | null;
    organizationId?: string | null;
  } | null;
};

function parseString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function resolveOrganizationId(value: { organizationId?: unknown; orgId?: unknown }): string | null {
  return parseString(value.organizationId) ?? parseString(value.orgId) ?? null;
}

function resolveTenantId(value: { tenantId?: unknown; organizationId?: unknown; orgId?: unknown }): string | null {
  return parseString(value.tenantId) ?? parseString(value.organizationId) ?? parseString(value.orgId) ?? null;
}

export function normalizeAppRole(role: unknown): AppRole | null {
  const value = parseString(role);
  if (!value) return null;

  if (value in ROLE_ALIASES) {
    return ROLE_ALIASES[value];
  }

  return (
    value === 'SUPER_ADMIN' ||
    value === 'ORG_ADMIN' ||
    value === 'WAREHOUSE_MANAGER' ||
    value === 'DISPATCHER' ||
    value === 'ACCOUNTANT' ||
    value === 'DRIVER' ||
    value === 'MERCHANT'
      ? value
      : null
  ) as AppRole | null;
}

/**
 * NextAuth-style authOptions for compatibility and configuration.
 */
export const authOptions: any = {
  callbacks: {
    async jwt({ token, user }: { token: AuthJWT; user?: AuthUser }) {
      if (user) {
        token.tenantId = user.tenantId ?? user.organizationId ?? user.orgId ?? token.tenantId ?? null;
        token.organizationId = user.organizationId ?? user.orgId ?? token.organizationId ?? null;
        token.orgId = token.organizationId;
        token.sub = user.id ?? token.sub;
        token.role = normalizeAppRole(user.role) ?? normalizeAppRole(token.role) ?? null;
      }
      return token;
    },
    async session({ session, token }: { session: AppSession; token: AuthJWT }) {
      if (session.user) {
        session.user.tenantId = resolveTenantId(token);
        session.user.organizationId = resolveOrganizationId(token);
        session.user.role = normalizeAppRole(token.role) ?? session.user.role ?? null;
      }
      return session;
    }
  }
};

/**
 * Retrieves the authenticated user session in the Next.js App Router context.
 * This helper mimics NextAuth's getServerSession while using the project's 
 * existing base64 session cookie ('saas_session').
 */
export async function getServerSession(_options?: any) {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get('saas_session')?.value;
    
    if (!sessionToken) {
      return null;
    }

    // Verify HMAC signature and decode payload
    const decoded = await verifySession(sessionToken) as Record<string, unknown> | null;

    if (!decoded) {
      // Unsigned legacy token or tampered token — force re-login
      return null;
    }

    const userId = parseString(decoded.userId);
    const tenantId = resolveTenantId(decoded);
    const organizationId = resolveOrganizationId(decoded);

    if (!userId) {
      return null;
    }

    const baseSession: AppSession = {
      user: {
        id: userId,
        role: normalizeAppRole(decoded.role),
        email: parseString(decoded.email),
        name: parseString(decoded.name),
        tenantId,
        organizationId
      }
    };

    const callbacks = (_options?.callbacks ?? authOptions.callbacks) as
      | {
          jwt?: (params: { token: AuthJWT; user?: AuthUser }) => Promise<AuthJWT>;
          session?: (params: { session: AppSession; token: AuthJWT }) => Promise<AppSession>;
        }
      | undefined;

    if (!callbacks?.session) {
      return baseSession;
    }

    const token: AuthJWT = {
      sub: userId,
      role: normalizeAppRole(decoded.role),
      tenantId,
      organizationId,
      orgId: organizationId
    };

    return callbacks.session({ session: baseSession, token });
  } catch (error) {
    console.error("[Auth] Session retrieval failed:", error);
    return null;
  }
}
