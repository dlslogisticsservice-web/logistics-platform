import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext } from '@/lib/tenant/context';
import { appendShipmentLog } from '@/lib/shipping/workflow';
import { normalizeShipmentStatus } from '@/modules/orders/shipment_status/constants';

const VALID_TRANSITIONS: Record<string, string[]> = {
  ASSIGNED:          ['PICKED_UP', 'HANDED_TO_DRIVER'],
  PICKUP_REQUESTED:  ['HANDED_TO_DRIVER'],
  HANDED_TO_DRIVER:  ['PICKUP_CONFIRMED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'],
  PICKUP_CONFIRMED:  ['OUT_FOR_DELIVERY'],
  PICKED_UP:         ['IN_TRANSIT'],
  IN_TRANSIT:        ['OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY:  ['DELIVERED', 'FAILED', 'FAILED_DELIVERY', 'DELIVERY_REJECTED'],
  FAILED_DELIVERY:   ['RETURNED_TO_WAREHOUSE'],
  DELIVERY_REJECTED: ['RETURNED_TO_WAREHOUSE'],
};

export async function POST(request: Request) {
  try {
    const {
      orderId,
      status,
      driverId,
      failReason,
      receiverName,
      note,
      podImageUrl,
      retryAt,
      deliveredAt,
    } = await request.json();

    if (!orderId || !status) {
      return NextResponse.json({ error: 'orderId and status are required' }, { status: 400 });
    }

    const requestedStatus = String(status).trim().toUpperCase();
    const tenantContext = await getTenantContext(request);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        driverId: true,
        trackingId: true,
        organizationId: true,
        tenantId: true,
      },
    });

    if (!order) {
      return NextResponse.json({ message: 'Order not found' }, { status: 404 });
    }

    if (driverId && order.driverId !== driverId) {
      return NextResponse.json({ message: 'Not authorized for this order' }, { status: 403 });
    }

    if (tenantContext.organizationId && order.organizationId && tenantContext.organizationId !== order.organizationId) {
      return NextResponse.json({ message: 'Order is outside current organization scope' }, { status: 403 });
    }

    const allowed = VALID_TRANSITIONS[order.status] || [];
    if (!allowed.includes(requestedStatus)) {
      return NextResponse.json({
        message: `Cannot move from ${order.status} to ${requestedStatus}`,
      }, { status: 400 });
    }

    if (requestedStatus === 'FAILED_DELIVERY' && !String(failReason || '').trim()) {
      return NextResponse.json({ message: 'failure reason is required for FAILED_DELIVERY' }, { status: 400 });
    }

    // Count previous delivery attempts for attempt history
    let attemptNumber: number | undefined;
    if (requestedStatus === 'FAILED_DELIVERY' || requestedStatus === 'DELIVERY_REJECTED') {
      const priorAttempts = await prisma.orderTimeline.count({
        where: {
          orderId,
          status: { in: ['FAILED_DELIVERY', 'DELIVERY_REJECTED'] },
        },
      });
      attemptNumber = priorAttempts + 1;
    }

    const fromStatus = normalizeShipmentStatus(order.status);
    const shipmentStatus = requestedStatus === 'RETURNED_TO_WAREHOUSE' ? 'RETURNED' : normalizeShipmentStatus(requestedStatus);

    const deliveryTimestamp = deliveredAt ? new Date(deliveredAt) : new Date();
    const retryDate = retryAt ? new Date(retryAt) : null;

    const logMetadata: Record<string, unknown> = {
      driverId: driverId || order.driverId || null,
    };

    if (requestedStatus === 'PICKUP_CONFIRMED') {
      logMetadata.pickupTimestamp = new Date().toISOString();
      logMetadata.confirmationSource = 'DRIVER_APP';
      if (note) logMetadata.pickupNote = String(note).trim();
    }

    if (requestedStatus === 'DELIVERED') {
      if (receiverName) logMetadata.receiverName = String(receiverName).trim();
      if (note) logMetadata.deliveryNote = String(note).trim();
      logMetadata.deliveryTimestamp = deliveryTimestamp.toISOString();
      if (podImageUrl) {
        // POD placeholder path/url is stored as metadata for retrieval by timeline/log UIs.
        logMetadata.podImageUrl = String(podImageUrl).trim();
      }
    }

    if (requestedStatus === 'FAILED_DELIVERY' || requestedStatus === 'DELIVERY_REJECTED') {
      logMetadata.failureReason = String(failReason || '').trim();
      if (attemptNumber !== undefined) logMetadata.attemptNumber = attemptNumber;
      if (retryDate && Number.isFinite(retryDate.getTime())) {
        logMetadata.retryAt = retryDate.toISOString();
      }
    }

    if (requestedStatus === 'RETURNED_TO_WAREHOUSE') {
      logMetadata.returnedToWarehouseAt = new Date().toISOString();
      if (failReason) {
        logMetadata.returnReason = String(failReason).trim();
      }
    }

    const updateData: any = { status: shipmentStatus };
    if ((requestedStatus === 'FAILED_DELIVERY' || requestedStatus === 'DELIVERY_REJECTED' || requestedStatus === 'FAILED') && failReason) {
      updateData.notes = String(failReason).trim();
    }
    if (requestedStatus === 'RETURNED_TO_WAREHOUSE') {
      updateData.warehouseStatus = 'RETURNED_TO_WAREHOUSE';
    }

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: updateData,
      });

      await appendShipmentLog({
        orderId,
        status: requestedStatus === 'RETURNED_TO_WAREHOUSE' ? 'RETURNED_TO_WAREHOUSE' : shipmentStatus,
        fromStatus,
        updatedBy: 'DRIVER_APP',
        note:
          requestedStatus === 'DELIVERED'
            ? `Delivered${receiverName ? ` to ${String(receiverName).trim()}` : ''}`
            : requestedStatus === 'PICKUP_CONFIRMED'
              ? 'Driver confirmed pickup of shipment'
              : requestedStatus === 'FAILED_DELIVERY'
                ? `Failed delivery attempt${attemptNumber ? ` #${attemptNumber}` : ''}: ${String(failReason || '').trim()}`
                : requestedStatus === 'DELIVERY_REJECTED'
                  ? `Delivery rejected${attemptNumber ? ` (attempt #${attemptNumber})` : ''}: ${String(failReason || '').trim()}`
                  : requestedStatus === 'RETURNED_TO_WAREHOUSE'
                    ? 'Returned to warehouse after failed/rejected delivery'
                    : `Status updated to ${shipmentStatus} by driver`,
        actorId: driverId || order.driverId || null,
        actorType: 'DRIVER',
        metadata: logMetadata,
        organizationId: order.organizationId ?? tenantContext.organizationId ?? null,
        tenantId: order.tenantId ?? tenantContext.tenantId ?? null,
        db: tx,
      });
    });

    // Send SMS to customer on key status changes
    try {
      const { sendSMS, getOrderSMSMessage } = await import('@/lib/sms/sms.service');
      if (['OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'FAILED_DELIVERY', 'DELIVERY_REJECTED'].includes(requestedStatus)) {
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
            status: shipmentStatus,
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
      if (['CONFIRMED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'FAILED_DELIVERY', 'DELIVERY_REJECTED'].includes(requestedStatus)) {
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
            status: shipmentStatus,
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

    if (driverId) {
      const newDriverStatus = ['DELIVERED', 'FAILED', 'FAILED_DELIVERY', 'DELIVERY_REJECTED', 'RETURNED_TO_WAREHOUSE'].includes(requestedStatus) ? 'AVAILABLE' : 'BUSY';
      await (prisma.driver as any).update({
        where: { id: driverId },
        data: { status: newDriverStatus },
      }).catch(() => {});
    }

    return NextResponse.json({ success: true, status: requestedStatus, trackingId: order.trackingId });
  } catch (error: any) {
    console.error('[Driver Status]', error);
    return NextResponse.json({ error: 'Failed to update status' }, { status: 500 });
  }
}
