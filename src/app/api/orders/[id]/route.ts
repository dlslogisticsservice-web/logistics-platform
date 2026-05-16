import { NextResponse } from 'next/server';
import { apiError, apiSuccess } from '@/lib/apiResponse';
import { getErrorMessage } from '@/lib/getErrorMessage';
import { OrderService, OrderServiceError } from '@/services/order.service';
import { getTenantContext } from '@/lib/tenant/context';
import { extractAuditContext, extractSystemAuditContext } from '@/lib/orders/audit-context';
import { withAuth } from '@/lib/api/withAuth';

export const GET = withAuth(async (
  _request: Request,
  context: { params: Promise<{ id: string }> },
  _authCtx
) => {
  try {
    const { id } = await context.params;
    const order = await OrderService.getTrackingDetails(id);
    if (!order) return NextResponse.json(apiError('Order not found', 404), { status: 404 });
    return NextResponse.json(apiSuccess(order));
  } catch (error) {
    return NextResponse.json(apiError(getErrorMessage(error), 500), { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER', 'WAREHOUSE_MANAGER', 'ACCOUNTANT', 'MERCHANT'] });

export const PATCH = withAuth(async (
  request: Request,
  context: { params: Promise<{ id: string }> },
  ctx
) => {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const tenantContext = await getTenantContext(request);
    const session = ctx.session;

    const auditContext = session?.user
      ? extractAuditContext({
          session: session as any,
          tenantId: tenantContext.tenantId,
          organizationId: tenantContext.organizationId,
          source: 'API',
        })
      : extractSystemAuditContext({
          organizationId: tenantContext.organizationId,
          tenantId: tenantContext.tenantId,
          source: 'API',
        });

    const warehouseAction = String(body.warehouseAction || body.warehouse_action || '').trim().toUpperCase();

    if (warehouseAction) {
      const result = await OrderService.updateWarehouseLifecycle({
        orderId: id,
        action: warehouseAction as any,
        warehouseId: body.warehouseId || body.warehouse_id || null,
        note: body.note || null,
        auditContext,
        actorId: session?.user?.id || null,
        actorType: session?.user ? 'ADMIN' : 'SYSTEM',
      });

      if ((result as any)?.error) {
        return NextResponse.json(apiError((result as any).error, 422), { status: 422 });
      }

      return NextResponse.json(apiSuccess((result as any)?.data ?? result));
    }

    // If just a status update
    if (body.status && !body.action) {
      const result = await OrderService.updateStatus(id, body.status, auditContext);
      if ((result as any)?.error) {
        return NextResponse.json(apiError((result as any).error, 422), { status: 422 });
      }
      return NextResponse.json(apiSuccess((result as any)?.data ?? result));
    }

    // Full admin update
    const updatedOrder = await OrderService.adminUpdateOrder({
      orderId: id,
      auditContext,
      ...body,
    });
    return NextResponse.json(apiSuccess(updatedOrder));
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json(apiError(error.message, error.statusCode), { status: error.statusCode });
    }
    console.error('Order update error:', error);
    return NextResponse.json(apiError(getErrorMessage(error), 500), { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER', 'WAREHOUSE_MANAGER'] });
