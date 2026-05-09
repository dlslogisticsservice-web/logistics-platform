// TEST LINK
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getDrivers } from '@/lib/simulation/driver-simulator';

// 🟢 GET (Live Simulation for Map)
export async function GET() {
  try {
    const drivers = getDrivers();
    return NextResponse.json({ drivers });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false });
  }
}

// 🔵 POST (تحديث الموقع)
export async function POST(req: Request) {
  try {
    const body = await req.json();

    await prisma.driver.update({
      where: { id: body.driverId },
      data: {
      }
    });

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error(error);
    return NextResponse.json({ success: false });
  }
}