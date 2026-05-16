import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { ETAEngine } from "@/lib/logistics/ETAEngine";
import { OrderService } from "@/services/order.service";
import { getTenantContext } from "@/lib/tenant/context";
import { extractSystemAuditContext } from "@/lib/orders/audit-context";
import { withAuth } from "@/lib/api/withAuth";

export const POST = withAuth(async (request: Request) => {
  try {
    const body = await request.json();

    const orderId = String(body?.orderId || "").trim();
    const routeId = String(body?.routeId || "").trim();
    const driverId = String(body?.driverId || "").trim();
    const currentLat = Number(body?.currentLat);
    const currentLng = Number(body?.currentLng);

    if (!orderId || !routeId || !driverId) {
      return NextResponse.json(
        { success: false, message: "orderId, routeId, and driverId are required" },
        { status: 400 }
      );
    }

    // Extract tenant context for audit
    const tenantContext = await getTenantContext(request);

    // Create audit context with driver as actor
    const auditContext = extractSystemAuditContext({
      organizationId: tenantContext.organizationId,
      tenantId: tenantContext.tenantId,
      source: 'DRIVER_APP',
      actorId: driverId,
    });

    const outForDeliveryResult = await OrderService.updateStatus(orderId, "OUT_FOR_DELIVERY", auditContext);
    if ((outForDeliveryResult as any)?.error && Number((outForDeliveryResult as any)?.status || 0) !== 422) {
      return NextResponse.json(
        { success: false, message: (outForDeliveryResult as any).error },
        { status: Number((outForDeliveryResult as any).status || 422) }
      );
    }

    const statusResult = await OrderService.updateStatus(orderId, "DELIVERED", auditContext);
    if ((statusResult as any)?.error) {
      return NextResponse.json(
        { success: false, message: (statusResult as any).error },
        { status: Number((statusResult as any).status || 422) }
      );
    }

    await prisma.routeStop.updateMany({
      where: { routeId, orderId },
      data: {
        status: "COMPLETED",
      },
    });

    const pendingStops = await prisma.routeStop.count({
      where: { routeId, status: "PENDING" },
    });

    const resolvedLat = Number.isFinite(currentLat) ? currentLat : 30.0444;
    const resolvedLng = Number.isFinite(currentLng) ? currentLng : 31.2357;

    await ETAEngine.updateRouteETAs({
      routeId,
      currentLat: resolvedLat,
      currentLng: resolvedLng,
    });

    const routeStatus = pendingStops === 0 ? "COMPLETED" : "IN_PROGRESS";

    const updatedRoute = await prisma.$transaction(async (tx) => {
      const route = await tx.route.update({
        where: { id: routeId },
        data: { status: routeStatus },
        include: {
          stops: {
            orderBy: { sequence: "asc" },
            include: {
              order: {
                select: {
                  id: true,
                  trackingId: true,
                  customerName: true,
                  deliveryAddress: true,
                  status: true,
                },
              },
            },
          },
        },
      });

      await tx.driver.update({
        where: { id: driverId },
        data: {
          status: routeStatus === "COMPLETED" ? "AVAILABLE" : "BUSY",
          latitude: resolvedLat,
          longitude: resolvedLng,
          lastLocationUpdate: new Date(),
        },
      });

      return route;
    });

    return NextResponse.json({
      success: true,
      data: {
        route: updatedRoute,
        pendingStops,
      },
    });
  } catch (error) {
    console.error("POST /api/orders/deliver failed:", error);
    return NextResponse.json({ success: false, message: "Failed to deliver stop" }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DRIVER', 'DISPATCHER'] });
