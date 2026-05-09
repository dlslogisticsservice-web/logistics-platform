import { cookies } from 'next/headers';

type AppRole = 'SUPER_ADMIN' | 'ADMIN' | 'DISPATCHER' | 'DRIVER' | 'MERCHANT';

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

function decodeSessionToken(sessionToken: string): Record<string, unknown> | null {
  try {
    const normalized = sessionToken.replace(/-/g, '+').replace(/_/g, '/');
    const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const json = Buffer.from(`${normalized}${padding}`, 'base64').toString('utf-8');
    const parsed = JSON.parse(json) as Record<string, unknown>;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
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
        token.role = user.role ?? token.role ?? null;
      }
      return token;
    },
    async session({ session, token }: { session: AppSession; token: AuthJWT }) {
      if (session.user) {
        session.user.tenantId = resolveTenantId(token);
        session.user.organizationId = resolveOrganizationId(token);
        session.user.role = parseString(token.role) ?? session.user.role ?? null;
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
      console.log("[Auth] No session cookie found.");
      return null;
    }
    
    // Decode custom base64 session used in this project.
    const decoded = decodeSessionToken(sessionToken);

    if (!decoded) {
      console.log('[Auth] Failed to decode session cookie payload.');
      return null;
    }

    const userId = parseString(decoded.userId);
    const tenantId = resolveTenantId(decoded);
    const organizationId = resolveOrganizationId(decoded);

    if (!userId) {
      console.log("[Auth] Session data is incomplete:", decoded);
      return null;
    }

    const baseSession: AppSession = {
      user: {
        id: userId,
        role: parseString(decoded.role),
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
      role: parseString(decoded.role),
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
