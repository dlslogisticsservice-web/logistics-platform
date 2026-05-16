import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';
import { checkDriverLimit, LimitError } from '@/lib/billing/limits';
import { withAuth } from '@/lib/api/withAuth';

export const GET = withAuth(async (request: Request) => {
  try {
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get('branchId') || searchParams.get('branch_id') || 'global';

    const tenantContext = await getTenantContext(request);
    const whereClause: any = { ...tenantScopeWhere(tenantContext) };

    if (branchId !== 'global') {
      whereClause.branchId = branchId;
    }

    const drivers = await prisma.driver.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      include: { branch: true, orders: true }
    });

    return NextResponse.json({ success: true, data: drivers });
  } catch (error) {
    console.error("Fetch drivers error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER', 'WAREHOUSE_MANAGER'] });

export const POST = withAuth(async (request: Request) => {
  try {
    const tenantCtx = await getTenantContext(request);
    const organizationId = tenantCtx.organizationId || request.headers.get('x-organization-id');
    const { name, phone, vehicleType, branchId, driverType } = await request.json();
    if (!name || !phone) return NextResponse.json({ success: false, message: "Name and phone are required" }, { status: 400 });

    await checkDriverLimit(organizationId);

    const newDriver = await prisma.driver.create({
      data: {
        name,
        phone,
        vehicleType: vehicleType || 'Car',
        status: 'AVAILABLE',
        driverType: (driverType || 'BOTH') as any,
        branchId: branchId === 'global' ? null : branchId,
        organizationId: organizationId,
        tenantId: tenantCtx.tenantId,
      } as any
    });

    return NextResponse.json({ success: true, data: newDriver }, { status: 201 });
  } catch (error) {
    if (error instanceof LimitError) {
      return NextResponse.json(
        { success: false, message: error.message, limit: error.limit, current: error.current },
        { status: 402 }
      );
    }
    console.error("Create driver error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER', 'WAREHOUSE_MANAGER'] });
