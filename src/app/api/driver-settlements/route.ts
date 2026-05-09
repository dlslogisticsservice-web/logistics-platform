import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { appendShipmentLog, createOrderStatusHistory } from '@/lib/shipping/workflow';

export async function GET() {
  try {
    const settlements = await prisma.driverSettlement.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        driver: true
      }
    });
    return NextResponse.json({ success: true, data: settlements });
  } catch (error: any) {
    console.error("Fetch driver settlements error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { driverId } = body;

    if (!driverId) {
      return NextResponse.json({ success: false, message: "Driver ID missing" }, { status: 400 });
    }

    // Capture all successfully delivered but unsettled orders for target driver
    const ordersToSettle = await prisma.order.findMany({
      where: {
        driverId,
        status: 'DELIVERED',
        driverSettlementId: null
      }
    });

    if (ordersToSettle.length === 0) {
      return NextResponse.json({ success: false, message: "No unsettled deliveries available to process." }, { status: 400 });
    }

    const totalCOD = ordersToSettle.reduce((acc, curr) => acc + (curr.codAmount || 0), 0);
    // Let's implement a fixed commission model: 10% of order COD amount payload
    const driverEarnings = totalCOD * 0.10;
    const companyShare = totalCOD - driverEarnings;
    const settledAmount = driverEarnings;

    const newSettlement = await prisma.driverSettlement.create({
      data: {
        driverId,
        totalCOD,
        driverEarnings,
        companyShare,
        settledAmount
      }
    });

    // Link target orders safely and update their statuses strictly.
    await prisma.order.updateMany({
      where: { id: { in: ordersToSettle.map(o => o.id) } },
      data: {
        driverSettlementId: newSettlement.id,
        status: 'DRIVER_SETTLED'
      }
    });

    await Promise.all(
      ordersToSettle.map((order) =>
        Promise.all([
          createOrderStatusHistory({
            orderId: order.id,
            status: 'DRIVER_SETTLED',
          }),
          appendShipmentLog({
            orderId: order.id,
            status: 'DRIVER_SETTLED',
            updatedBy: 'DRIVER_SETTLEMENT_SERVICE',
            note: 'Driver settlement completed',
          }),
        ])
      )
    );

    return NextResponse.json({ success: true, data: newSettlement });
  } catch (error: any) {
    console.error("Create driver settlement error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
