import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { appendShipmentLog, createOrderStatusHistory } from '@/lib/shipping/workflow';

export async function GET() {
  try {
    const settlements = await prisma.settlement.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        merchant: true
      }
    });
    return NextResponse.json({ success: true, data: settlements });
  } catch (error: any) {
    console.error("Fetch settlements error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { merchantId } = body;

    if (!merchantId) {
      return NextResponse.json({ success: false, message: "Merchant ID missing" }, { status: 400 });
    }

    // Process all DELIVERED orders for this merchant that are NOT yet settled!
    const ordersToSettle = await prisma.order.findMany({
      where: {
        merchantId,
        status: 'DELIVERED',
        settlementId: null
      }
    });

    if (ordersToSettle.length === 0) {
      return NextResponse.json({ success: false, message: "No unsettled DELIVERED orders found for this merchant." }, { status: 400 });
    }

    const totalCOD = ordersToSettle.reduce((acc, curr) => acc + (curr.codAmount || 0), 0);
    const companyRevenue = totalCOD * 0.10; // strictly 10%
    const paidToMerchant = totalCOD - companyRevenue;
    const remainingBalance = 0; // Settling forces it to 0 inherently on this snapshot.

    const newSettlement = await prisma.settlement.create({
      data: {
        merchantId,
        totalCOD,
        companyRevenue,
        paidToMerchant,
        remainingBalance
      }
    });

    // Mark orders as securely settled
    await prisma.order.updateMany({
      where: {
        id: { in: ordersToSettle.map(o => o.id) }
      },
      data: {
        settlementId: newSettlement.id,
        status: 'SETTLED'
      }
    });

    await Promise.all(
      ordersToSettle.map((order) =>
        Promise.all([
          createOrderStatusHistory({
            orderId: order.id,
            status: 'SETTLED',
          }),
          appendShipmentLog({
            orderId: order.id,
            status: 'SETTLED',
            updatedBy: 'SETTLEMENT_SERVICE',
            note: 'Merchant settlement completed',
          }),
        ])
      )
    );

    // Update the native merchant wallet balance (deduct what was just paid out)
    const merchant = await prisma.merchant.findUnique({ where: { id: merchantId } });
    if (merchant) {
      await prisma.merchant.update({
        where: { id: merchantId },
        data: { balance: Math.max(0, merchant.balance - paidToMerchant) }
      });
    }

    return NextResponse.json({ success: true, data: newSettlement });
  } catch (error: any) {
    console.error("Create settlement error:", error);
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
