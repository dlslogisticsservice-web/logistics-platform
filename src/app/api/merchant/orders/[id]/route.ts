import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const order = await prisma.order.findUnique({
      where: { id },
      select: {
        id: true, trackingId: true, customerName: true, customerPhone: true,
        deliveryAddress: true, governorate: true, codAmount: true,
        productName: true, quantity: true, status: true, notes: true,
        createdAt: true, deliveredAt: true, merchantId: true,
        driver: { select: { name: true, phone: true, vehicleType: true } },
        orderTimeline: {
          select: { status: true, note: true, timestamp: true, updatedBy: true },
          orderBy: { timestamp: 'asc' },
        },
      },
    });

    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    return NextResponse.json({ order });
  } catch (error: any) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
