import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const { orderId, driverId, photoBase64, note } = await request.json();

    if (!orderId || !photoBase64) {
      return NextResponse.json({ error: 'orderId and photoBase64 are required' }, { status: 400 });
    }

    // Validate order belongs to driver
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, driverId: true, status: true, trackingId: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (driverId && order.driverId !== driverId) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    // Store proof as JSON in notes field
    const proofData = JSON.stringify({
      type: 'PROOF_OF_DELIVERY',
      photo: photoBase64,
      note: note || '',
      timestamp: new Date().toISOString(),
      driverId,
    });

    await prisma.order.update({
      where: { id: orderId },
      data: { notes: proofData },
    });

    return NextResponse.json({ success: true, trackingId: order.trackingId });
  } catch (error: any) {
    console.error('[Proof of Delivery]', error);
    return NextResponse.json({ error: 'Failed to save proof' }, { status: 500 });
  }
}
