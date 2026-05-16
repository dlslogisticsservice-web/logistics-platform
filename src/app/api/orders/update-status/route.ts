import { NextResponse } from 'next/server';
import { OrderService } from '@/services/order.service';
import { withAuth } from '@/lib/api/withAuth';
import { parseBody, ZodValidationError, validationErrorResponse, assertOwnership, idField } from '@/lib/api/validation';
import { extractAuditContext } from '@/lib/orders/audit-context';
import prisma from '@/lib/prisma';
import { z } from 'zod';

const ALLOWED_STATUSES = [
  'PICKUP_REQUESTED',
  'HANDED_TO_DRIVER',
  'PICKUP_CONFIRMED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED',
  'FAILED_DELIVERY',
  'DELIVERY_REJECTED',
  'RETURNED',
] as const;

const updateStatusSchema = z.object({
  orderId: idField,
  status: z.enum(ALLOWED_STATUSES, { errorMap: () => ({ message: 'Invalid status value' }) }),
});

export const POST = withAuth(async (req, _routeCtx, ctx) => {
  try {
    const body = await parseBody(updateStatusSchema, req);
    const existingOrder = await prisma.order.findUnique({
      where: { id: body.orderId },
      select: { id: true, tenantId: true, organizationId: true },
    });
    if (!existingOrder) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }
    assertOwnership(existingOrder, ctx);
    const auditContext = extractAuditContext({
      session: ctx.session,
      tenantId: ctx.tenantId,
      organizationId: ctx.organizationId,
      source: 'API',
    });
    const result = await OrderService.updateStatus(body.orderId, body.status, auditContext);
    try {
      const { sendSMS, getOrderSMSMessage } = await import('@/lib/sms/sms.service');
      if (['OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'].includes(body.status)) {
        const smsOrder = await prisma.order.findUnique({
          where: { id: body.orderId },
          select: { customerName: true, customerPhone: true, trackingId: true, driver: { select: { name: true, phone: true } } },
        });
        if (smsOrder?.customerPhone) {
          const message = getOrderSMSMessage({ status: body.status, customerName: smsOrder.customerName, trackingId: smsOrder.trackingId, driverName: smsOrder.driver?.name, driverPhone: smsOrder.driver?.phone });
          if (message) void sendSMS({ to: smsOrder.customerPhone, message });
        }
      }
    } catch (smsErr) {
      console.warn('[SMS] Failed to send notification:', smsErr);
    }
    if ((result as { error?: string } | null)?.error) {
      return NextResponse.json({ success: false, message: (result as { error: string }).error }, { status: 422 });
    }
    return NextResponse.json({ success: true, data: (result as { data?: unknown } | null)?.data ?? result });
  } catch (err) {
    if (err instanceof ZodValidationError) return validationErrorResponse(err);
    if (err instanceof Error && (err as { _statusCode?: number })._statusCode === 404) {
      return NextResponse.json({ success: false, message: 'Order not found' }, { status: 404 });
    }
    console.error('[update-status] error:', err);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER', 'WAREHOUSE_MANAGER'] });
