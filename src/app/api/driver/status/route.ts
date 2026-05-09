import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

const VALID_TRANSITIONS: Record<string, string[]> = {
  ASSIGNED:         ['PICKED_UP'],
  PICKED_UP:        ['IN_TRANSIT'],
  IN_TRANSIT:       ['OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'FAILED'],
};

export async function POST(request: Request) {
  try {
    const { orderId, status, driverId, failReason } = await request.json();

    if (!orderId || !status) {
      return NextResponse.json({ error: 'orderId and status are required' }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, driverId: true, trackingId: true },
    });

    if (!order) {
      return NextResponse.json({ message: 'Order not found' }, { status: 404 });
    }

    if (driverId && order.driverId !== driverId) {
      return NextResponse.json({ message: 'Not authorized for this order' }, { status: 403 });
    }

    const allowed = VALID_TRANSITIONS[order.status] || [];
    if (!allowed.includes(status)) {
      return NextResponse.json({
        message: `Cannot move from ${order.status} to ${status}`,
      }, { status: 400 });
    }

    const updateData: any = { status };
    if (status === 'FAILED' && failReason) updateData.notes = failReason;

    await prisma.order.update({ where: { id: orderId }, data: updateData });

    // Send SMS to customer on key status changes
    try {
      const { sendSMS, getOrderSMSMessage } = await import('@/lib/sms/sms.service');
      if (['OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'].includes(status)) {
        const fullOrder = await prisma.order.findUnique({
          where: { id: orderId },
          select: {
            customerName: true,
            customerPhone: true,
            trackingId: true,
            driver: { select: { name: true, phone: true } },
          },
        });
        if (fullOrder?.customerPhone) {
          const message = getOrderSMSMessage({
            status,
            customerName: fullOrder.customerName,
            trackingId: fullOrder.trackingId,
            driverName: fullOrder.driver?.name,
            driverPhone: fullOrder.driver?.phone,
          });
          if (message) {
            void sendSMS({ to: fullOrder.customerPhone, message });
          }
        }
      }
    } catch (smsErr) {
      console.warn('[SMS] Failed to send notification:', smsErr);
    }

    // Send WhatsApp notification
    try {
      const { sendWhatsApp, getOrderWhatsAppMessage } = await import('@/lib/whatsapp/whatsapp.service');
      if (['CONFIRMED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'].includes(status)) {
        const waOrder = await prisma.order.findUnique({
          where: { id: orderId },
          select: {
            customerName: true,
            customerPhone: true,
            trackingId: true,
            codAmount: true,
            driver: { select: { name: true, phone: true } },
          },
        });
        if (waOrder?.customerPhone) {
          const message = getOrderWhatsAppMessage({
            status,
            customerName: waOrder.customerName,
            trackingId: waOrder.trackingId,
            driverName: waOrder.driver?.name,
            driverPhone: waOrder.driver?.phone,
            codAmount: waOrder.codAmount,
          });
          if (message) {
            void sendWhatsApp({ to: waOrder.customerPhone, message });
          }
        }
      }
    } catch (waErr) {
      console.warn('[WhatsApp] Failed:', waErr);
    }

    try {
      await (prisma.orderTimeline as any).create({
        data: {
          orderId,
          status,
          note: status === 'FAILED' ? failReason : null,
          description: status === 'FAILED'
            ? (failReason || 'Failed delivery')
            : `Status updated to ${status} by driver`,
          timestamp: new Date(),
        },
      });
    } catch {}

    if (driverId) {
      const newDriverStatus = ['DELIVERED', 'FAILED'].includes(status) ? 'AVAILABLE' : 'BUSY';
      await (prisma.driver as any).update({
        where: { id: driverId },
        data: { status: newDriverStatus },
      }).catch(() => {});
    }

    return NextResponse.json({ success: true, status, trackingId: order.trackingId });
  } catch (error: any) {
    console.error('[Driver Status]', error);
    return NextResponse.json({ error: 'Failed to update status' }, { status: 500 });
  }
}
