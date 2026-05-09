import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const merchants = await prisma.merchant.findMany({
      select: {
        id: true, name: true, companyName: true, phone: true, balance: true,
        orders: {
          where: { status: "DELIVERED" },
          select: {
            id: true, trackingId: true, codAmount: true,
            governorate: true, createdAt: true,
          },
        },
      },
    });

    const BASE_FEE = 45;

    const summary = merchants
      .map(m => {
        const totalCOD = m.orders.reduce((s, o) => s + (o.codAmount || 0), 0);
        return {
          merchantId:    m.id,
          merchantName:  m.companyName || m.name,
          phone:         m.phone,
          ordersCount:   m.orders.length,
          totalCOD,
          deliveryFees:  m.orders.length * BASE_FEE,
          netToMerchant: totalCOD - m.orders.length * BASE_FEE,
          balance:       m.balance || 0,
          orders:        m.orders,
        };
      })
      .filter(m => m.ordersCount > 0);

    return NextResponse.json({ summary });
  } catch (error: any) {
    console.error("[Finance Settlements GET]", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { merchantId, orderIds, deliveryFeePerOrder } = await request.json();

    if (!merchantId || !orderIds?.length) {
      return NextResponse.json({ error: "merchantId and orderIds are required" }, { status: 400 });
    }

    const orders = await prisma.order.findMany({
      where: { id: { in: orderIds }, merchantId, status: "DELIVERED" },
      select: { id: true, codAmount: true, trackingId: true },
    });

    if (!orders.length) {
      return NextResponse.json({ error: "No eligible orders found" }, { status: 400 });
    }

    const feePerOrder    = deliveryFeePerOrder || 45;
    const totalCOD       = orders.reduce((s, o) => s + (o.codAmount || 0), 0);
    const companyRevenue = orders.length * feePerOrder;
    const paidToMerchant = totalCOD - companyRevenue;

    const settlement = await prisma.settlement.create({
      data: {
        merchantId,
        totalCOD,
        companyRevenue,
        paidToMerchant,
        remainingBalance: 0,
      },
    });

    await prisma.merchant.update({
      where: { id: merchantId },
      data: { balance: { increment: paidToMerchant } },
    });

    return NextResponse.json({
      success: true,
      settlement,
      summary: { totalCOD, companyRevenue, paidToMerchant },
    });
  } catch (error: any) {
    console.error("[Finance Settlements POST]", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
