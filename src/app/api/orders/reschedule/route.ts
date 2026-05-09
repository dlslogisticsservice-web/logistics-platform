import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const { orderId, action, reason, scheduledDate } = await request.json();

    // action: 'retry' | 'return_to_merchant' | 'cancel'

    if (!orderId || !action) {
      return NextResponse.json({ error: 'orderId and action are required' }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, trackingId: true, merchantId: true, driverId: true, codAmount: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (!['FAILED', 'RETURN_REQUESTED'].includes(order.status)) {
      return NextResponse.json({
        error: `Cannot reschedule order with status ${order.status}`,
      }, { status: 400 });
    }

    let newStatus: string;
    let note: string;

    switch (action) {
      case 'retry':
        newStatus = 'CONFIRMED';
        note = `Re-scheduled for retry. ${scheduledDate ? 'Date: ' + scheduledDate : ''} ${reason ? 'Reason: ' + reason : ''}`.trim();
        break;
      case 'return_to_merchant':
        newStatus = 'RETURN_REQUESTED';
        note = `Return to merchant requested. ${reason || ''}`.trim();
        break;
      case 'cancel':
        newStatus = 'CANCELLED' as any;
        note = `Order cancelled. ${reason || ''}`.trim();
        break;
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    await prisma.order.update({
      where: { id: orderId },
      data: {
        status: newStatus,
        driverId: action === 'retry' ? null : order.driverId,
        notes: note,
      },
    });

    try {
      await (prisma.orderTimeline as any).create({
        data: {
          orderId,
          status: newStatus,
          description: note,
          timestamp: new Date(),
        },
      });
    } catch {}

    return NextResponse.json({
      success: true,
      trackingId: order.trackingId,
      newStatus,
      action,
    });
  } catch (error: any) {
    console.error('[Reschedule]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
