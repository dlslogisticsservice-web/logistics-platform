import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const driverId = searchParams.get("driverId");
    if (!driverId) return NextResponse.json({ error: "driverId required" }, { status: 400 });
    const driver = await (prisma.driver as any).findUnique({
      where: { id: driverId },
      select: { id: true, name: true, phone: true, pricePerOrder: true, bonusRate: true, bonusTarget: true, notes: true, isActive: true, status: true, vehicleType: true },
    });
    if (!driver) return NextResponse.json({ error: "Driver not found" }, { status: 404 });
    return NextResponse.json({ driver });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { driverId, pricePerOrder, bonusRate, bonusTarget, notes, isActive } = await request.json();
    if (!driverId) return NextResponse.json({ error: "driverId required" }, { status: 400 });
    const driver = await (prisma.driver as any).update({
      where: { id: driverId },
      data: {
        ...(pricePerOrder !== undefined && { pricePerOrder: Number(pricePerOrder) }),
        ...(bonusRate     !== undefined && { bonusRate:     Number(bonusRate)     }),
        ...(bonusTarget   !== undefined && { bonusTarget:   Number(bonusTarget)   }),
        ...(notes         !== undefined && { notes                                }),
        ...(isActive      !== undefined && { isActive:      Boolean(isActive)     }),
      },
      select: { id: true, name: true, pricePerOrder: true, bonusRate: true, bonusTarget: true, notes: true, isActive: true },
    });
    return NextResponse.json({ success: true, driver });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
