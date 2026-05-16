import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { withAuth } from '@/lib/api/withAuth';

export const GET = withAuth(async (request: Request) => {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const organizationId = request.headers.get('x-organization-id');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');

    if (!organizationId) {
        return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const whereClause: any = { organizationId };

    if (search) {
      whereClause.OR = [
        { name: { contains: search } },
        { phone: { contains: search } },
      ];
    }

    const totalRecords = await prisma.customer.count({ where: whereClause });

    const customers = await prisma.customer.findMany({
      where: whereClause,
      include: {
         _count: {
             select: { orders: true }
         }
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit
    });

    return NextResponse.json({ 
        success: true, 
        data: customers,
        meta: { total: totalRecords, page, limit, totalPages: Math.ceil(totalRecords / limit) }
    });
  } catch (error) {
    console.error("Fetch customers error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'ACCOUNTANT', 'DISPATCHER', 'WAREHOUSE_MANAGER', 'MERCHANT'] });

export const POST = withAuth(async (request: Request) => {
  try {
    const organizationId = request.headers.get('x-organization-id');
    if (!organizationId) {
        return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const { name, phone, address, notes } = await request.json();

    const customer = await prisma.customer.create({
       data: {
          name, phone, address, notes, organizationId
       }
    });

    return NextResponse.json({ success: true, data: customer });
  } catch (error: any) {
    if (error.code === 'P2002') {
       return NextResponse.json({ success: false, message: "A customer with this phone number already exists." }, { status: 400 });
    }
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'MERCHANT'] });
