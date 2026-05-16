import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

const DEV_DEBUG_ROUTES_ENABLED =
  process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEV_DEBUG_ROUTES === 'true';

export async function GET() {
  if (!DEV_DEBUG_ROUTES_ENABLED) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const driverCount = await prisma.driver.count();
    const locationCount = await prisma.driverLocation.count();

    const drivers = await prisma.driver.findMany();
    const locations = await prisma.driverLocation.findMany();

    return NextResponse.json({
      driverCount,
      locationCount,
      drivers,
      locations
    });
  } catch (error) {
    console.error("DB ERROR:", error);
    return NextResponse.json({ error: "DB FAIL" }, { status: 500 });
  }
}
