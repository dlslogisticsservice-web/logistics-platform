import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { OrderService } from "@/services/order.service";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const routeId = String(body?.routeId || "").trim();
    const driverId = String(body?.driverId || "").trim();

    if (!routeId || !driverId) {
      return NextResponse.json(
        { success: false, message: "routeId and driverId are required" },
        { status: 400 }
      );
    }

    const route = await prisma.route.findUnique({ where: { id: routeId } });
    if (!route) {
      return NextResponse.json({ success: false, message: "Route not found" }, { status: 404 });
    }

    if (route.driverId && route.driverId !== driverId) {
      return NextResponse.json(
        { success: false, message: "Route is assigned to a different driver" },
        { status: 409 }
      );
    }

    const updatedRoute = await prisma.$transaction(async (tx) => {
      const updated = await tx.route.update({
        where: { id: routeId },
        data: {
          driverId,
          status: "IN_PROGRESS",
        },
        include: {
          stops: {
            orderBy: { sequence: "asc" },
            include: { order: true },
          },
        },
      });

      const stopOrderIds = updated.stops.map((stop) => stop.orderId);
      void stopOrderIds;

      await tx.driver.update({
        where: { id: driverId },
        data: { status: "BUSY" },
      });

      return updated;
    });

    for (const stop of updatedRoute.stops) {
      const transitionResult = await OrderService.updateStatus(stop.orderId, "IN_TRANSIT");
      if ((transitionResult as any)?.error) {
        // Some orders may still be before pickup in the lifecycle; skip invalid transitions.
        continue;
      }
    }

    return NextResponse.json({ success: true, data: updatedRoute });
  } catch (error) {
    console.error("POST /api/routes/start failed:", error);
    return NextResponse.json({ success: false, message: "Failed to start route" }, { status: 500 });
  }
}
