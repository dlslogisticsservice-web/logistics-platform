import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { withAuth } from '@/lib/api/withAuth';

export const GET = withAuth(async (request: Request) => {
  try {
    const organizationId = request.headers.get('x-organization-id');
    const branches = await prisma.branch.findMany({
      where: organizationId ? { organizationId } : {},
      orderBy: { name: 'asc' }
    });
    return NextResponse.json({ success: true, data: branches });
  } catch (error) {
    console.error("Fetch branches error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'WAREHOUSE_MANAGER', 'DISPATCHER', 'ACCOUNTANT'] });

export const POST = withAuth(async (request: Request) => {
  try {
    const organizationId = request.headers.get('x-organization-id');
    const { name, location, manager } = await request.json();
    if (!name) return NextResponse.json({ success: false, message: "Branch name is required" }, { status: 400 });

    const newBranch = await prisma.branch.create({
      data: {
        name,
        location,
        manager,
        organizationId: organizationId
      }
    });

    return NextResponse.json({ success: true, data: newBranch }, { status: 201 });
  } catch (error) {
    console.error("Create branch error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'WAREHOUSE_MANAGER'] });
