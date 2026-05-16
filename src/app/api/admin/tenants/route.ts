import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const role = request.headers.get('x-user-role');
    if (role !== 'SUPER_ADMIN') {
        return NextResponse.json({ success: false, message: "Unauthorized: Super Admin access required" }, { status: 403 });
    }

    const organizations = await prisma.organization.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
          users: true
      }
    });

    return NextResponse.json({ success: true, data: organizations });
  } catch (error) {
    console.error("Fetch tenants error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}

// Allows SuperAdmin or Tenant themselves to update logo
export async function PUT(request: Request) {
    try {
        const role = request.headers.get('x-user-role');
        const organizationIdHeader = request.headers.get('x-organization-id');
        const { organizationId, logoUrl, status, plan } = await request.json();

        // Security check
        const targetOrgId = role === 'SUPER_ADMIN' ? (organizationId || organizationIdHeader) : organizationIdHeader;

        if (!targetOrgId) {
            return NextResponse.json({ success: false, message: "Organization ID missing" }, { status: 400 });
        }

        const updated = await prisma.organization.update({
            where: { id: targetOrgId },
            data: {
                ...(logoUrl && { logo: logoUrl }),
                ...(status && { status }),
                ...(plan && { subscriptionPlan: plan })
            }
        });

        return NextResponse.json({ success: true, data: updated });
    } catch(err) {
        return NextResponse.json({ success: false, message: "Failed to update Tenant" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const role = request.headers.get('x-user-role');
        if (role !== 'SUPER_ADMIN') {
            return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 403 });
        }

        const { name, subscriptionPlan } = await request.json();
        
        const newTenant = await prisma.organization.create({
            data: {
               name,
               subscriptionPlan: subscriptionPlan || 'BASIC',
               status: 'ACTIVE',
            }
        });

        // Automatically create a root branch for the new tenant
        await prisma.branch.create({
            data: {
                name: 'Main HQ',
                organizationId: newTenant.id
            }
        });

        return NextResponse.json({ success: true, data: newTenant });
    } catch(err) {
        return NextResponse.json({ success: false, message: "Failed to create Tenant" }, { status: 500 });
    }
}
