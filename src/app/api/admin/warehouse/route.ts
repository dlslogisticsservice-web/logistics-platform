import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get('branchId') || searchParams.get('branch_id') || 'global';
    const organizationId = request.headers.get('x-organization-id');

    const whereClause: any = {};
    if (organizationId) {
      whereClause.organizationId = organizationId;
    }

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
}

export async function POST(request: Request) {
  try {
    const organizationId = request.headers.get('x-organization-id');
    const { name, location, branchId } = await request.json();
    
    if (!name) return NextResponse.json({ success: false, message: "Warehouse name is required" }, { status: 400 });

    const newWarehouse = await prisma.warehouse.create({
      data: {
        name,
        location,
        branchId: branchId === 'global' ? null : branchId,
        organizationId: organizationId
      }
    });

    return NextResponse.json({ success: true, data: newWarehouse }, { status: 201 });
  } catch (error) {
    console.error("Create warehouse error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
