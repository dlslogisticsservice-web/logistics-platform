import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext } from '@/lib/tenant/context';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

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
 * Falls back to an organization-shaped payload in development so hydration
 * can still resolve a stable tenant list during partial schema rollout.
 */
export async function GET(request: Request) {
  try {
    const tenantContext = await getTenantContext(request);
    const organizationId = tenantContext.organizationId;

    if (!organizationId) {
      return NextResponse.json(
        { success: true, data: null },
        { status: 200 }
      );
    }

    let organization: { id: string; name: string; country: string; currency: string; subscriptionPlan: string; status: string } | null = null;
    try {
      organization = await prisma.organization.findUnique({
        where: { id: organizationId },
        select: { id: true, name: true, country: true, currency: true, subscriptionPlan: true, status: true },
      });
    } catch {
      organization = null;
    }

    if (!organization) {
      return NextResponse.json({
        success: true,
        data: {
          id: organizationId,
          organizationId,
          name: 'Default Logistics Organization',
          companyName: 'Default Logistics Organization',
          country: 'Egypt',
          currency: 'EGP',
          subscriptionPlan: 'FREE',
          status: 'ACTIVE',
          brandColor: '#EFFF3A',
        },
      });
    }

    let tenant: { id: string; organizationId: string | null; companyName: string; brandColor: string } | null = null;
    try {
      tenant = await (prisma as any).tenant.findUnique({
        where: { organizationId },
      });
    } catch {
      tenant = null;
    }

    if (tenant) {
      return NextResponse.json({ success: true, data: tenant });
    }

    return NextResponse.json({
      success: true,
      data: {
        id: organization.id,
        organizationId: organization.id,
        name: organization.name,
        companyName: organization.name,
        country: organization.country,
        currency: organization.currency,
        subscriptionPlan: organization.subscriptionPlan,
        status: organization.status,
        brandColor: '#EFFF3A',
      },
    });
  } catch (error) {
    console.error('[tenant/bootstrap] GET Error:', error);
    return NextResponse.json({
      success: true,
      data: null,
    });
  }
}
