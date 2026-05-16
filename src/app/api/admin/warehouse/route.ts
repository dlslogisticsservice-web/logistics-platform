import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext } from '@/lib/tenant/context';
import { withAuth } from '@/lib/api/withAuth';

export const GET = withAuth(async (request: Request) => {
  try {
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get('branchId') || searchParams.get('branch_id') || 'global';
    const tenantContext = await getTenantContext(request);
    const organizationId = tenantContext.organizationId;

    if (!organizationId) {
      return NextResponse.json({ success: false, message: 'Organization context not found' }, { status: 401 });
    }

    const whereClause: any = {};
    whereClause.organizationId = organizationId;

    if (branchId !== 'global') {
      whereClause.branchId = branchId;
    }

    const warehouses = await prisma.warehouse.findMany({
      where: whereClause,
      include: {
        branch: true,
        inventory: true
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ success: true, data: warehouses });
  } catch (error) {
    console.error("Fetch warehouses error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'WAREHOUSE_MANAGER', 'DISPATCHER'] });

export const POST = withAuth(async (request: Request) => {
  try {
    const tenantContext = await getTenantContext(request);
    const organizationId = tenantContext.organizationId;
    const { name, location, branchId } = await request.json();

    if (!organizationId) {
      return NextResponse.json({ success: false, message: 'Organization context not found' }, { status: 401 });
    }
    
    if (!name) return NextResponse.json({ success: false, message: "Warehouse name is required" }, { status: 400 });

    const newWarehouse = await prisma.warehouse.create({
      data: {
        name,
        location,
        branchId: branchId === 'global' ? null : branchId,
        organizationId
      }
    });

    return NextResponse.json({ success: true, data: newWarehouse }, { status: 201 });
  } catch (error) {
    console.error("Create warehouse error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'WAREHOUSE_MANAGER'] });
