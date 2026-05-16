import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { withAuth } from '@/lib/api/withAuth';
import { tenantScopeWhere } from '@/lib/tenant/context';

function valid(v: unknown): v is number { return typeof v === 'number' && Number.isFinite(v) && v !== 0; }

const handler = async (request: Request, ctx: any) => {
  const tenantContext = { tenantId: ctx.tenantId, organizationId: ctx.organizationId };
  try {
    const where = tenantScopeWhere(tenantContext);
    const driversRaw = await (prisma.driver as any).findMany({
      where,
      select: {
        id: true, name: true, phone: true, status: true, vehicleType: true,
        latitude: true, longitude: true, lastLocationUpdate: true,
        orders: {
          where: { status: { in: ['ASSIGNED','PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY','CONFIRMED'] } },
          select: { id: true, trackingId: true, status: true, customerName: true, customerPhone: true, deliveryAddress: true, lat: true, lng: true, codAmount: true },
          take: 20,
        },
      },
    });
    const allOrders = await prisma.order.findMany({
      where: { ...where, status: { in: ['CREATED','CONFIRMED','ASSIGNED','PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY'] } },
      select: { id: true, trackingId: true, status: true, customerName: true, deliveryAddress: true, lat: true, lng: true, driverId: true, codAmount: true },
      take: 200,
    });
    const drivers = driversRaw.map((d: any) => {
      const lat = valid(Number(d.latitude)) ? Number(d.latitude) : null;
      const lng = valid(Number(d.longitude)) ? Number(d.longitude) : null;
      const orders = (d.orders || []).filter((o: any) => valid(Number(o.lat)) && valid(Number(o.lng))).map((o: any) => ({
        ...o,
        lat: Number(o.lat),
        lng: Number(o.lng),
      }));
      return {
        id: d.id,
        name: d.name,
        phone: d.phone || '',
        status: d.status || 'OFFLINE',
        vehicleType: d.vehicleType || null,
        location: lat !== null && lng !== null ? { lat, lng, createdAt: d.lastLocationUpdate } : null,
        orders,
        activeOrdersCount: orders.length,
      };
    });
    const orders = allOrders
      .filter((o: any) => valid(Number(o.lat)) && valid(Number(o.lng)))
      .map((o: any) => ({ ...o, lat: Number(o.lat), lng: Number(o.lng), driverId: o.driverId || null }));
    const summary = { total: drivers.length, available: drivers.filter((d: any) => d.status === 'AVAILABLE').length, busy: drivers.filter((d: any) => d.status === 'BUSY' || d.activeOrdersCount > 0).length, offline: drivers.filter((d: any) => d.status === 'OFFLINE').length };
    return NextResponse.json({ drivers, orders, summary, routes: [] });
  } catch (error) {
    console.error("TRACKING ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch tracking data" }, { status: 500 });
  }
};

export const GET = withAuth(handler);
