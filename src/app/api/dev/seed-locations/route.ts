import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    console.log("SEED START");
    await prisma.driverLocation.deleteMany();
    await prisma.order.deleteMany();
    await prisma.driver.deleteMany();

    const ORG_ID = "a7364116-0e07-42e9-8f90-a2681b708d54";

    const driverSeeds = [
      { id: "d1", name: "Driver 1", phone: "01000000001", status: "AVAILABLE", vehicleType: "CAR",   driverType: "BOTH", latitude: 30.0444 + (Math.random()-0.5)*0.03, longitude: 31.2357 + (Math.random()-0.5)*0.03, organizationId: ORG_ID },
      { id: "d2", name: "Driver 2", phone: "01000000002", status: "BUSY",      vehicleType: "BIKE",  driverType: "BOTH", latitude: 30.0626 + (Math.random()-0.5)*0.03, longitude: 31.3219 + (Math.random()-0.5)*0.03, organizationId: ORG_ID },
      { id: "d3", name: "Driver 3", phone: "01000000003", status: "AVAILABLE", vehicleType: "TRUCK", driverType: "BOTH", latitude: 30.0921 + (Math.random()-0.5)*0.03, longitude: 31.3280 + (Math.random()-0.5)*0.03, organizationId: ORG_ID },
    ];

    await prisma.driver.createMany({ data: driverSeeds });

    for (const seed of driverSeeds) {
      const moveLat = seed.latitude + (Math.random() - 0.5) * 0.004;
      const moveLng = seed.longitude + (Math.random() - 0.5) * 0.004;
      await prisma.driverLocation.create({ data: { driverId: seed.id, lat: moveLat, lng: moveLng } });
      await (prisma.driver as any).update({ where: { id: seed.id }, data: { latitude: moveLat, longitude: moveLng } });
    }

    const d1 = driverSeeds[0]; const d2 = driverSeeds[1];
    await prisma.order.createMany({
      data: [
        { id: "o1", trackingId: "TRK-O1", customerName: "أحمد محمد",   customerPhone: "01000000011", deliveryAddress: "شارع التحرير، وسط البلد", status: "OUT_FOR_DELIVERY", lat: 30.0444, lng: 31.2357, driverId: "d1", organizationId: ORG_ID, driverLat: d1.latitude, driverLng: d1.longitude },
        { id: "o2", trackingId: "TRK-O2", customerName: "Sara Ahmed",   customerPhone: "01000000012", deliveryAddress: "Nasr City, Block 5",        status: "ASSIGNED",         lat: 30.0626, lng: 31.3219, driverId: "d2", organizationId: ORG_ID, driverLat: d2.latitude, driverLng: d2.longitude },
        { id: "o3", trackingId: "TRK-O3", customerName: "محمد حسن",    customerPhone: "01000000013", deliveryAddress: "Maadi, Street 9",            status: "IN_TRANSIT",       lat: 29.9602, lng: 31.2569, driverId: "d1", organizationId: ORG_ID, driverLat: d1.latitude, driverLng: d1.longitude },
        { id: "o4", trackingId: "TRK-O4", customerName: "Nour Ahmed",   customerPhone: "01000000014", deliveryAddress: "Heliopolis, Cairo",          status: "CREATED",          lat: 30.0921, lng: 31.3280, organizationId: ORG_ID },
        { id: "o5", trackingId: "TRK-O5", customerName: "علي إبراهيم", customerPhone: "01000000015", deliveryAddress: "Zamalek, Cairo",             status: "CONFIRMED",        lat: 30.0621, lng: 31.2178, driverId: "d2", organizationId: ORG_ID, driverLat: d2.latitude, driverLng: d2.longitude },
      ],
    });

    console.log("SEED DONE");
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error("SEED ERROR:", error);
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}
