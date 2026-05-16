import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';
import { withAuth } from '@/lib/api/withAuth';

export const GET = withAuth(async (request: Request) => {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';
    const branchId = searchParams.get('branchId') || searchParams.get('branch_id') || 'global';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');

    const tenantContext = await getTenantContext(request);
    const whereClause: any = { ...tenantScopeWhere(tenantContext) };
    
    if (branchId !== 'global') {
      whereClause.branchId = branchId;
    }

    if (search) {
      whereClause.OR = [
        { trackingId: { contains: search } },
        { customerPhone: { contains: search } },
        { customerName: { contains: search } },
      ];
    }
    if (status) {
      whereClause.status = status;
    }

    const totalRecords = await prisma.order.count({ where: whereClause });

    const orders = await prisma.order.findMany({
      where: whereClause,
      include: {
        driver: true,
        merchant: true,
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit
    });

    return NextResponse.json({ 
        success: true, 
        data: orders,
        meta: { total: totalRecords, page, limit, totalPages: Math.ceil(totalRecords / limit) }
    });
  } catch (error) {
    console.error("Fetch admin orders error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER', 'WAREHOUSE_MANAGER', 'ACCOUNTANT', 'MERCHANT'] });
