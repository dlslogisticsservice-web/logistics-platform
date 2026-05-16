import { NextResponse } from 'next/server';
import { apiError, apiSuccess } from '@/lib/apiResponse';
import { ValidationError } from '@/lib/errors';
import { getErrorMessage } from '@/lib/getErrorMessage';
import { OrderService, OrderServiceError } from '@/services/order.service';
import { withAuth } from '@/lib/api/withAuth';
import { parseBody, ZodValidationError, validationErrorResponse, assertOwnership, idField } from '@/lib/api/validation';
import { extractAuditContext } from '@/lib/orders/audit-context';
import prisma from '@/lib/prisma';
import { z } from 'zod';

const assignSchema = z.object({
  orderId: idField,
  driverId: z.union([idField, z.literal('')]).optional(),
});

export const POST = withAuth(async (req, ctx) => {
  try {
    const body = await parseBody(assignSchema, req);
    const { orderId, driverId } = body;

    // Verify the order belongs to this tenant
    const existingOrder = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, tenantId: true, organizationId: true },
    });

    if (!existingOrder) {
      return NextResponse.json(apiError('Order not found', 404), { status: 404 });
    }

    assertOwnership(existingOrder, ctx);

    // If a driverId is provided, verify the driver belongs to the same tenant
    if (driverId) {
      const existingDriver = await prisma.driver.findUnique({
        where: { id: driverId },
        select: { id: true, organizationId: true },
      });

      if (!existingDriver) {
        return NextResponse.json(apiError('Driver not found', 404), { status: 404 });
      }

      assertOwnership({ organizationId: existingDriver.organizationId }, ctx);
    }

    // Extract audit context from request
    const auditContext = extractAuditContext({
      session: ctx.session,
      tenantId: ctx.tenantId,
      organizationId: ctx.organizationId,
      source: 'API',
    });

    const updatedOrder = await OrderService.assignDriver({ orderId, driverId, auditContext });

    return NextResponse.json(apiSuccess(updatedOrder));
  } catch (error) {
    if (error instanceof ZodValidationError) return validationErrorResponse(error);

    if (error instanceof ValidationError) {
      return NextResponse.json(apiError(error.message, 400), { status: 400 });
    }

    if (error instanceof OrderServiceError) {
      return NextResponse.json(apiError(error.message, error.statusCode), { status: error.statusCode });
    }

    if (error instanceof Error && (error as { _statusCode?: number })._statusCode === 404) {
      return NextResponse.json(apiError('Order not found', 404), { status: 404 });
    }

    console.error('Assign driver error:', error);
    return NextResponse.json(apiError(getErrorMessage(error), 500), { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER', 'WAREHOUSE_MANAGER'] });