import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext } from '@/lib/tenant/context';

export async function POST(request: Request) {
  try {
    const { driverId, latitude, longitude } = await request.json();

    if (!driverId || latitude == null || longitude == null) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json({ error: 'Invalid coordinates' }, { status: 400 });
    }

    // Org-scope: if tenant context has an organizationId, verify driver belongs to same org
    const tenantContext = await getTenantContext(request);
    if (tenantContext.organizationId) {
      const driver = await (prisma.driver as any).findUnique({
        where: { id: driverId },
        select: { organizationId: true },
      });
      if (!driver) {
        return NextResponse.json({ error: 'Driver not found' }, { status: 404 });
      }
      if (driver.organizationId && driver.organizationId !== tenantContext.organizationId) {
        return NextResponse.json({ error: 'Driver is outside current organization scope' }, { status: 403 });
      }
    }

    await (prisma.driver as any).update({
      where: { id: driverId },
      data: {
        latitude: lat,
        longitude: lng,
        lastLocationUpdate: new Date(),
        status: 'BUSY',
      },
    });

    await prisma.driverLocation.create({
      data: { driverId, lat, lng },
    });

    return NextResponse.json({ success: true, lat, lng });
  } catch (error: any) {
    console.error('[Driver Location]', error);
    return NextResponse.json({ error: 'Failed to update location' }, { status: 500 });
  }
}
