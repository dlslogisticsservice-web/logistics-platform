import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext } from '@/lib/tenant/context';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const DEFAULT_ACCENT = '#EFFF3A';

export async function GET(request: Request) {
  try {
    const tenantContext = await getTenantContext(request);

    let brandColor = DEFAULT_ACCENT;

    if (tenantContext.tenantId) {
      try {
        const tenant = await (prisma as any).tenant.findUnique({
          where: { id: tenantContext.tenantId },
          select: { brandColor: true },
        });

        if (tenant?.brandColor) {
          brandColor = String(tenant.brandColor);
        }
      } catch {
        // Tenant table might not exist before migration rollout.
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        tenantId: tenantContext.tenantId,
        organizationId: tenantContext.organizationId,
        brandColor,
      },
    });
  } catch (error) {
    console.error('Tenant theme error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to load tenant theme' },
      { status: 500 }
    );
  }
}
