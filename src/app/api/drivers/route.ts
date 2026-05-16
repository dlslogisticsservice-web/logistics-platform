import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';
import { checkDriverLimit, LimitError } from '@/lib/billing/limits';

const createDriverSchema = z.object({
  name: z.string().trim().min(1, 'name is required'),
  phone: z.string().trim().min(1, 'phone is required'),
  vehicleType: z.string().trim().optional(),
  status: z.string().trim().optional(),
});

const updateDriverStatusSchema = z.object({
  id: z.string().trim().min(1, 'id is required'),
  status: z.enum(['AVAILABLE', 'BUSY']),
});

export async function GET(request: Request) {
  try {
    const tenantContext = await getTenantContext(request);

    let drivers: any[] = [];
    try {
      console.log("[Tracking] Fetched drivers...");
      drivers = await (prisma.driver as any).findMany({
        where: tenantScopeWhere(tenantContext),
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          phone: true,
          status: true,
          vehicleType: true,
          latitude: true,
          longitude: true,
          createdAt: true,
        },
      });
    } catch {
      console.warn("[Tracking] Primary driver query failed, using fallback...");
      const where = tenantContext.organizationId
        ? { organizationId: tenantContext.organizationId }
        : undefined;

      drivers = await prisma.driver.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          name: true,
          phone: true,
          status: true,
          vehicleType: true,
          latitude: true,
          longitude: true,
          createdAt: true,
        },
      });
    }

    return NextResponse.json({ success: true, data: drivers });
  } catch (error) {
    console.error('[Tracking] Fetch drivers error:', error);
    return NextResponse.json(
      { success: true, data: [] },
      { status: 200 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const tenantContext = await getTenantContext(request);
    const { id, status } = updateDriverStatusSchema.parse(body);

    const existing = await (prisma.driver as any).findFirst({
      where: {
        id,
        ...tenantScopeWhere(tenantContext),
      },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Driver not found' }, { status: 404 });
    }

    const updated = await (prisma.driver as any).update({
      where: { id },
      data: { status },
      select: {
        id: true,
        name: true,
        phone: true,
        status: true,
        vehicleType: true,
        latitude: true,
        longitude: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, message: 'Validation error', errors: error.issues },
        { status: 400 }
      );
    }

    console.error('Update driver status error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const tenantContext = await getTenantContext(request);
    const { name, phone, vehicleType, status } = createDriverSchema.parse(body);

    const organization = tenantContext.organizationId
      ? await prisma.organization.findUnique({ where: { id: tenantContext.organizationId } })
      : await prisma.organization.findFirst();

    await checkDriverLimit(organization?.id);

    if (!organization) {
      return NextResponse.json(
        { success: false, message: 'No organization found for this tenant context' },
        { status: 400 }
      );
    }

    let newDriver: any;
    try {
      newDriver = await (prisma.driver as any).create({
        data: {
          name,
          phone,
          vehicleType: vehicleType || 'Car',
          status: status || 'AVAILABLE',
          tenantId: tenantContext.tenantId,
          organizationId: organization.id,
        },
        select: {
          id: true,
          name: true,
          phone: true,
          status: true,
          vehicleType: true,
          createdAt: true,
        },
      });
    } catch {
      newDriver = await prisma.driver.create({
        data: {
          name,
          phone,
          vehicleType: vehicleType || 'Car',
          status: status || 'AVAILABLE',
          organizationId: organization.id,
        },
        select: {
          id: true,
          name: true,
          phone: true,
          status: true,
          vehicleType: true,
          createdAt: true,
        },
      });
    }

    return NextResponse.json({ success: true, data: newDriver }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, message: 'Validation error', errors: error.issues },
        { status: 400 }
      );
    }

    if (error instanceof LimitError) {
      return NextResponse.json(
        { success: false, message: error.message, limit: error.limit, current: error.current },
        { status: 402 }
      );
    }

    console.error('Create driver error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
