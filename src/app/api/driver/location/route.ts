import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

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
