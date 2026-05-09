import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const driverId = String(searchParams.get("driverId") || "").trim();

    if (!driverId) {
      return NextResponse.json({ success: false, message: "driverId is required" }, { status: 400 });
    }

    const routes = await prisma.route.findMany({
      where: { driverId },
      orderBy: { createdAt: "desc" },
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
                driverLat: true,
                driverLng: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json({ success: true, data: routes });
  } catch (error) {
    console.error("GET /api/routes failed:", error);
    return NextResponse.json({ success: false, message: "Failed to fetch routes" }, { status: 500 });
  }
}
