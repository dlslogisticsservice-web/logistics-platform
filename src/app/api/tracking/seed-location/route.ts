/**
 * TEST ONLY endpoint — seeds a DriverLocation row so the map shows something.
 *
 * Usage:
 *   POST /api/tracking/seed-location
 *   Body: { "driverId": "<id>", "lat": 30.0444, "lng": 31.2357 }
 *
 * If driverId is omitted, the first driver in the DB is used.
 *
 * Remove or protect this endpoint before going to production.
 */

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { emitDriverLocationUpdate } from '@/lib/realtime/driverLocationEmitter';

export async function POST(request: Request) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not available in production' }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => ({}));

    let driverId = typeof body?.driverId === 'string' ? body.driverId.trim() : '';
    const lat = body?.lat != null ? Number(body.lat) : 30.0444;
    const lng = body?.lng != null ? Number(body.lng) : 31.2357;

    // If no driverId supplied, use the first driver in DB
    if (!driverId) {
      const first = await prisma.driver.findFirst({ select: { id: true, name: true } });
      if (!first) {
        return NextResponse.json({ error: 'No drivers in database' }, { status: 404 });
      }
      driverId = first.id;
      console.log(`[seed-location] Using first driver: ${first.name} (${first.id})`);
    }

    const [location] = await prisma.$transaction([
      prisma.driverLocation.create({ data: { driverId, lat, lng } }),
      prisma.driver.update({
        where: { id: driverId },
        data: { latitude: lat, longitude: lng, lastLocationUpdate: new Date() },
      }),
    ]);

    emitDriverLocationUpdate({
      driverId,
      lat,
      lng,
    });

    return NextResponse.json({ success: true, driverId, lat, lng, locationId: location.id }, { status: 201 });
  } catch (error) {
    console.error('seed-location error:', error);
    return NextResponse.json({ success: false, message: String(error) }, { status: 500 });
  }
}

// GET — list all current DriverLocation rows (for quick verification)
export async function GET() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not available in production' }, { status: 403 });
  }

  try {
    const locations = await prisma.driverLocation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const drivers = await prisma.driver.findMany({
      select: { id: true, name: true, latitude: true, longitude: true, lastLocationUpdate: true },
    });

    return NextResponse.json({ locationRows: locations, drivers }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ success: false, message: String(error) }, { status: 500 });
  }
}
