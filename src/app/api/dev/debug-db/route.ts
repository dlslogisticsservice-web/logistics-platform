import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const driverCount = await prisma.driver.count();
    const locationCount = await prisma.driverLocation.count();

    const drivers = await prisma.driver.findMany();
    const locations = await prisma.driverLocation.findMany();

    console.log("DRIVER COUNT:", driverCount);
    console.log("LOCATION COUNT:", locationCount);
    console.log("DRIVERS:", drivers);
    console.log("LOCATIONS:", locations);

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
