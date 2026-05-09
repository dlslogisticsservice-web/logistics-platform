import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext } from '@/lib/tenant/context';

/**
 * POST /api/tenant/bootstrap
 *
 * Idempotently creates a Tenant record for the caller's Organization.
 * Safe to call multiple times — uses upsert so no duplicates are created.
 */
export async function POST(request: Request) {
  try {
    const tenantContext = await getTenantContext(request);
    const organizationId = tenantContext.organizationId;

    if (!organizationId) {
      return NextResponse.json(
        { success: false, message: 'No organization context found in session.' },
        { status: 401 }
      );
    }

    const organization = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true },
    });

    if (!organization) {
      return NextResponse.json(
        { success: false, message: 'Organization not found.' },
        { status: 404 }
      );
    }

    // Use (prisma as any) to handle pre-migration state where Tenant table may not yet exist.
    try {
      const tenant = await (prisma as any).tenant.upsert({
        where: { organizationId },
        update: {},
        create: {
          organizationId,
          companyName: organization.name,
        },
      });

      return NextResponse.json({ success: true, data: tenant });
    } catch (dbError: any) {
      // If Tenant table doesn't exist yet (migration not run), return a helpful message.
      if (
        String(dbError?.message || '').includes('does not exist') ||
        String(dbError?.code || '') === 'P2021'
      ) {
        return NextResponse.json(
          {
            success: false,
            message:
              'Tenant table not yet created. Run `npx prisma db push` to apply the schema migration.',
          },
          { status: 503 }
        );
      }
      throw dbError;
    }
  } catch (error) {
    console.error('[tenant/bootstrap] Error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/tenant/bootstrap
 *
 * Returns the current Tenant for the caller's Organization, if one exists.
 */
export async function GET(request: Request) {
  try {
    const tenantContext = await getTenantContext(request);
    const organizationId = tenantContext.organizationId;

    if (!organizationId) {
      return NextResponse.json(
        { success: false, message: 'No organization context found in session.' },
        { status: 401 }
      );
    }

    try {
      const tenant = await (prisma as any).tenant.findUnique({
        where: { organizationId },
      });

      return NextResponse.json({ success: true, data: tenant ?? null });
    } catch (dbError: any) {
      if (
        String(dbError?.message || '').includes('does not exist') ||
        String(dbError?.code || '') === 'P2021'
      ) {
        return NextResponse.json({ success: true, data: null });
      }
      throw dbError;
    }
  } catch (error) {
    console.error('[tenant/bootstrap] GET Error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
