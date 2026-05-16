import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authOptions, getServerSession } from '@/lib/auth';

export type TenantContext = {
  tenantId: string | null;
  organizationId: string | null;
};

type TenantRecord = {
  id: string;
  organizationId: string | null;
};

function normalizeId(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return normalized.length > 0 ? normalized : null;
}

function getHeader(request: Request | NextRequest | null, key: string): string | null {
  if (!request) return null;
  return normalizeId(request.headers.get(key));
}

async function resolveExistingDevelopmentOrganizationId(): Promise<string | null> {
  try {
    const organization = await prisma.organization.findFirst({
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    return normalizeId(organization?.id);
  } catch {
    return null;
  }
}

export async function getTenantContext(request?: Request | NextRequest | null): Promise<TenantContext> {
  return getCurrentTenant(request);
}

function getDefaultDevOrgId(): string {
  return normalizeId(process.env.DEV_FALLBACK_ORG_ID)
    ?? normalizeId(process.env.DEFAULT_ORGANIZATION_ID)
    ?? '';
}

async function resolveBaseContext(request?: Request | NextRequest | null): Promise<TenantContext> {
  const session = await getServerSession(authOptions);

  const allowHeaderContext = process.env.NODE_ENV !== 'production' || Boolean(session?.user?.id);
  const headerTenantId = allowHeaderContext ? getHeader(request ?? null, 'x-tenant-id') : null;
  const headerOrganizationId = allowHeaderContext ? getHeader(request ?? null, 'x-organization-id') : null;

  const sessionTenantId = normalizeId((session?.user as { tenantId?: string | null } | null)?.tenantId);
  const sessionOrganizationId = normalizeId((session?.user as { organizationId?: string | null } | null)?.organizationId);

  const organizationId = headerOrganizationId ?? sessionOrganizationId ?? null;
  const tenantId = headerTenantId ?? sessionTenantId ?? null;

  return {
    tenantId,
    organizationId,
  };
}

async function findTenantByOrganizationId(organizationId: string): Promise<TenantRecord | null> {
  try {
    const tenant = await (prisma as any).tenant.findUnique({
      where: { organizationId },
      select: { id: true, organizationId: true },
    });
    return (tenant as TenantRecord | null) ?? null;
  } catch {
    return null;
  }
}

async function findTenantById(tenantId: string): Promise<TenantRecord | null> {
  try {
    const tenant = await (prisma as any).tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, organizationId: true },
    });
    return (tenant as TenantRecord | null) ?? null;
  } catch {
    return null;
  }
}

async function ensureDefaultTenantBootstrap(targetOrganizationId?: string | null): Promise<TenantContext> {
  const organizationId =
    normalizeId(targetOrganizationId)
    ?? normalizeId(getDefaultDevOrgId())
    ?? await resolveExistingDevelopmentOrganizationId();

  if (!organizationId) {
    return {
      tenantId: null,
      organizationId: null,
    };
  }

  try {
    const organization = await prisma.organization.upsert({
      where: { id: organizationId },
      update: {},
      create: {
        id: organizationId,
        name: 'Default Logistics Organization',
        country: 'Egypt',
        currency: 'EGP',
        status: 'ACTIVE',
      },
      select: { id: true, name: true },
    });

    try {
      const tenant = await (prisma as any).tenant.upsert({
        where: { organizationId: organization.id },
        update: {},
        create: {
          organizationId: organization.id,
          companyName: organization.name,
        },
        select: { id: true },
      });

      return {
        tenantId: normalizeId((tenant as { id?: string } | null)?.id) || 'dev',
        organizationId: organization.id,
      };
    } catch {
      return {
        tenantId: 'dev',
        organizationId: organization.id,
      };
    }
  } catch {
    return {
      tenantId: 'dev',
      organizationId: organizationId || 'dev',
    };
  }
}

export async function getCurrentTenant(request?: Request | NextRequest | null): Promise<TenantContext> {
  const baseContext = await resolveBaseContext(request);
  const fallbackOrgId = normalizeId(getDefaultDevOrgId());

  // Development hardening: if middleware injected a synthetic legacy fallback,
  // replace it with configured fallback to keep org context stable.
  if (
    process.env.NODE_ENV !== 'production'
    && !baseContext.tenantId
    && baseContext.organizationId === 'default-org-id'
    && fallbackOrgId
  ) {
    baseContext.organizationId = fallbackOrgId;
  }

  if (baseContext.tenantId) {
    if (!baseContext.organizationId) {
      const linkedTenant = await findTenantById(baseContext.tenantId);
      if (linkedTenant) {
        return {
          tenantId: linkedTenant.id,
          organizationId: linkedTenant.organizationId,
        };
      }
    }

    return baseContext;
  }

  if (baseContext.organizationId) {
    const linkedTenant = await findTenantByOrganizationId(baseContext.organizationId);
    if (linkedTenant?.id) {
      return {
        tenantId: linkedTenant.id,
        organizationId: baseContext.organizationId,
      };
    }

    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        `[TenantContext] Tenant missing for organization ${baseContext.organizationId}. Attempting dev bootstrap fallback.`
      );
      return ensureDefaultTenantBootstrap(baseContext.organizationId);
    }

    console.warn('[TenantContext] Tenant missing and no development fallback allowed.');
    return baseContext;
  }

  console.warn('[TenantContext] No session/header tenant context found.');

  if (process.env.NODE_ENV !== 'production') {
    return ensureDefaultTenantBootstrap();
  }

  return baseContext;
}

export function tenantScopeWhere(context: TenantContext): Record<string, unknown> {
  if (context.tenantId && context.organizationId) {
    return {
      OR: [
        { tenantId: context.tenantId },
        { organizationId: context.organizationId },
      ],
    };
  }

  if (context.tenantId) {
    return { tenantId: context.tenantId };
  }

  if (context.organizationId) {
    return { organizationId: context.organizationId };
  }

  return {};
}
