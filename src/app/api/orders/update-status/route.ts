import { NextResponse } from 'next/server';
import { OrderService } from '@/services/order.service';
import { withAuth } from '@/lib/api/withAuth';
import { parseBody, ZodValidationError, validationErrorResponse, assertOwnership, idField } from '@/lib/api/validation';
import { extractAuditContext } from '@/lib/orders/audit-context';
import prisma from '@/lib/prisma';
import { z } from 'zod';

const ALLOWED_STATUSES = [
  'CREATED',
  'PICKUP_REQUESTED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED',
  'RETURNED',
] as const;

const updateStatusSchema = z.object({
  orderId: idField,
  status: z.enum(ALLOWED_STATUSES, { errorMap: () => ({ message: 'Invalid status value' }) }),
});

export const POST = withAuth(async (req, ctx) => {
  try {
    const body = await parseBody(updateStatusSchema, req);

    // Verify the order belongs to this tenant before mutating
    const existingOrder = await prisma.order.findUnique({
      where: { id: body.orderId },
      select: { id: true, tenantId: true, organizationId: true },
    });

    if (!existingOrder) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }

    assertOwnership(existingOrder, ctx);

    // Extract audit context from request
    const auditContext = extractAuditContext({
      session: ctx.session,
      tenantId: ctx.tenantId,
      organizationId: ctx.organizationId,
      source: 'API',
    });

    const result = await OrderService.updateStatus(body.orderId, body.status, auditContext);

    // Send SMS to customer on key status changes
    try {
      const { sendSMS, getOrderSMSMessage } = await import('@/lib/sms/sms.service');
      const smsStatuses = ['OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'];
      const newStatus = body?.status;
      if (smsStatuses.includes(newStatus)) {
        const smsOrder = await prisma.order.findUnique({
          where: { id: body?.orderId },
          select: {
            customerName: true,
            customerPhone: true,
            trackingId: true,
            driver: { select: { name: true, phone: true } },
          },
        });
        if (smsOrder?.customerPhone) {
          const message = getOrderSMSMessage({
            status: newStatus,
            customerName: smsOrder.customerName,
            trackingId: smsOrder.trackingId,
            driverName: smsOrder.driver?.name,
            driverPhone: smsOrder.driver?.phone,
          });
          if (message) {
            void sendSMS({ to: smsOrder.customerPhone, message });
          }
        }
      }
    } catch (smsErr) {
      console.warn('[SMS] Failed to send notification:', smsErr);
    }

    if ((result as { error?: string } | null)?.error) {
      return NextResponse.json(
        { success: false, message: (result as { error: string }).error },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      data: (result as { data?: unknown } | null)?.data ?? result,
    });
  } catch (err) {
    if (err instanceof ZodValidationError) return validationErrorResponse(err);
    if (err instanceof Error && (err as { _statusCode?: number })._statusCode === 404) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }
    console.error('update-status error:', err);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
});